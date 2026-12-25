import { and, asc, eq, lte, min } from "drizzle-orm";
import type {
  CheckInStatus,
  DayAnswer,
  HabitStatus,
  NewHabit,
  SavedHabit,
} from "../../../../shared/habits.ts";
import type { Database } from "../../db/connection.ts";
import { checkIns, habitSchedules, habits } from "../../db/schema.ts";
import { progressOn } from "./progress.ts";
import { placeOn, type Schedule, scheduleOn } from "./schedule.ts";

interface HabitOnDay {
  habit: Omit<SavedHabit, "progress">;
  status: HabitStatus;
  /** Which list it belongs in. A habit with a check-in that day stays "due". */
  place: ReturnType<typeof placeOn>;
  history: Schedule[];
}

/** The habits that have started by a day, or only one of them. */
async function findOnDay(
  db: Database,
  date: string,
  id?: number,
): Promise<HabitOnDay[]> {
  const rows = await db
    .select({
      id: habits.id,
      requestId: habits.requestId,
      name: habits.name,
      checkIn: checkIns.status,
      schedule: {
        startDate: habitSchedules.startDate,
        weekdays: habitSchedules.weekdays,
        archived: habitSchedules.archived,
      },
    })
    .from(habits)
    .innerJoin(habitSchedules, eq(habitSchedules.habitId, habits.id))
    .leftJoin(
      checkIns,
      and(eq(checkIns.habitId, habits.id), eq(checkIns.date, date)),
    )
    .where(id === undefined ? undefined : eq(habits.id, id))
    .orderBy(asc(habits.id));

  // One row per schedule, so the rows of a habit go together.
  return [...Map.groupBy(rows, (row) => row.id).values()].flatMap((group) => {
    const history = group.map((row) => row.schedule);
    const schedule = scheduleOn(history, date);
    const [first] = group;
    if (!first || !schedule) return [];
    const { checkIn, requestId, name } = first;
    return {
      habit: { id: first.id, requestId, name, weekdays: schedule.weekdays },
      status: checkIn ?? "open",
      place: placeOn(date, schedule, checkIn ?? undefined),
      history,
    };
  });
}

/** Every check-in up to a day, by habit and then by date, or those of one habit */
export async function findCheckIns(db: Database, until: string, id?: number) {
  const rows = await db
    .select({
      habitId: checkIns.habitId,
      date: checkIns.date,
      status: checkIns.status,
    })
    .from(checkIns)
    .where(
      and(
        lte(checkIns.date, until),
        id === undefined ? undefined : eq(checkIns.habitId, id),
      ),
    );
  const byHabit = new Map<number, Map<string, CheckInStatus>>();
  for (const { habitId, date, status } of rows) {
    const days = byHabit.get(habitId) ?? new Map<string, CheckInStatus>();
    byHabit.set(habitId, days.set(date, status));
  }
  return byHabit;
}

export async function listDay(
  db: Database,
  date: string,
  today: string,
): Promise<DayAnswer> {
  const all = await findOnDay(db, date);
  const [first] = await db
    .select({ day: min(habitSchedules.startDate) })
    .from(habitSchedules);
  const past = date === today ? await findCheckIns(db, today) : null;
  const at = (place: HabitOnDay["place"]) =>
    all
      .filter((found) => found.place === place)
      .map(({ habit, status, history }) => ({
        habit: {
          ...habit,
          progress:
            past && progressOn(today, history, past.get(habit.id) ?? new Map()),
        },
        status,
      }));
  return {
    date,
    today,
    firstDay: first?.day ?? null,
    habits: at("due").map(({ habit, status }) => ({ ...habit, status })),
    notDue: at("notDue").map(({ habit }) => habit),
    archived: at("archived").map(({ habit }) => habit),
  };
}

/** Gives the habit's id. Safe to repeat with the same request id (AC1.9). */
export async function addHabit(
  db: Database,
  { requestId, name, weekdays }: NewHabit,
  startDate: string,
): Promise<number> {
  return db.transaction(async (tx) => {
    // If the same request is being saved right now, this waits until it is done.
    const [added] = await tx
      .insert(habits)
      .values({ requestId, name })
      .onConflictDoNothing({ target: habits.requestId })
      .returning({ id: habits.id });
    if (added) {
      await tx
        .insert(habitSchedules)
        .values({ habitId: added.id, startDate, weekdays });
      return added.id;
    }
    const [existing] = await tx
      .select({ id: habits.id })
      .from(habits)
      .where(eq(habits.requestId, requestId));
    if (!existing) throw new Error("the new habit wasn't saved");
    return existing.id;
  });
}

/** What came of a change to one habit */
export type Outcome = "saved" | "unknown" | "not due";

interface HabitDay {
  id: number;
  date: string;
}

/** Safe to repeat: a day has one check-in per habit (AC2.5). */
export async function saveCheckIn(
  db: Database,
  { id, date }: HabitDay,
  { status }: { status: CheckInStatus },
): Promise<Outcome> {
  const [found] = await findOnDay(db, date, id);
  if (!found || found.place === "archived") return "unknown";
  if (found.place === "notDue") return "not due";
  await db
    .insert(checkIns)
    .values({ habitId: id, date, status })
    .onConflictDoUpdate({
      target: [checkIns.habitId, checkIns.date],
      set: { status },
    });
  return "saved";
}

/** Safe to repeat, and fine on any day: it only removes what is there (AC2.9). */
export async function removeCheckIn(
  db: Database,
  { id, date }: HabitDay,
): Promise<Outcome> {
  const [found] = await findOnDay(db, date, id);
  if (!found || found.place === "archived") return "unknown";
  await db
    .delete(checkIns)
    .where(and(eq(checkIns.habitId, id), eq(checkIns.date, date)));
  return "saved";
}

export async function renameHabit(
  db: Database,
  { id }: { id: number },
  { name }: { name: string },
): Promise<Outcome> {
  const renamed = await db
    .update(habits)
    .set({ name })
    .where(eq(habits.id, id))
    .returning({ id: habits.id });
  return renamed.length > 0 ? "saved" : "unknown";
}

/** Starts a new schedule on a day. What isn't in the change stays as it is. */
export async function changeSchedule(
  db: Database,
  { id, date }: HabitDay,
  change: { weekdays: number[] } | { archived: boolean },
): Promise<Outcome> {
  return db.transaction(async (tx) => {
    // The lock keeps two changes at once from undoing each other.
    await tx
      .select({ id: habits.id })
      .from(habits)
      .where(eq(habits.id, id))
      .for("update");
    const history = await tx
      .select()
      .from(habitSchedules)
      .where(eq(habitSchedules.habitId, id));
    const current = scheduleOn(history, date);
    if (!current) return "unknown";
    const { weekdays, archived } = { ...current, ...change };
    const isSame =
      archived === current.archived &&
      weekdays.join() === current.weekdays.join();
    if (isSame) return "saved";
    await tx
      .insert(habitSchedules)
      .values({ habitId: id, startDate: date, weekdays, archived })
      .onConflictDoUpdate({
        target: [habitSchedules.habitId, habitSchedules.startDate],
        set: { weekdays, archived },
      });
    return "saved";
  });
}
