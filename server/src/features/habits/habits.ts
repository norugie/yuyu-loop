import { and, asc, eq } from "drizzle-orm";
import type {
  HabitStatus,
  NewHabit,
  SavedHabit,
} from "../../../../shared/habits.ts";
import type { Database } from "../../db/connection.ts";
import { checkIns, habitSchedules, habits } from "../../db/schema.ts";
import { type Schedule, scheduleOn, weekdayOf } from "./schedule.ts";

interface HabitOnDay {
  id: number;
  name: string;
  status: HabitStatus;
  /** Whether it belongs in the list: it is due, or it already has a check-in. */
  listed: boolean;
}

/** The habits that have started and aren't archived on a day, or only one of them. */
async function findActive(
  db: Database,
  date: string,
  id?: number,
): Promise<HabitOnDay[]> {
  const rows = await db
    .select({
      id: habits.id,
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
    const history: Schedule[] = group.map((row) => row.schedule);
    const schedule = scheduleOn(history, date);
    const [habit] = group;
    if (!habit || !schedule || schedule.archived) return [];
    const due = schedule.weekdays.includes(weekdayOf(date));
    return {
      id: habit.id,
      name: habit.name,
      status: habit.checkIn ?? "open",
      listed: due || habit.checkIn !== null,
    };
  });
}

export async function listToday(
  db: Database,
  date: string,
): Promise<SavedHabit[]> {
  const active = await findActive(db, date);
  return active
    .filter((habit) => habit.listed)
    .map(({ id, name, status }) => ({ id, name, status }));
}

/** Nothing for a habit that is unknown, archived or not started. */
export async function findHabit(
  db: Database,
  id: number,
  date: string,
): Promise<HabitOnDay | undefined> {
  const [habit] = await findActive(db, date, id);
  return habit;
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

/** Safe to repeat: a day has one check-in per habit (AC2.5). */
export async function markDone(
  db: Database,
  habitId: number,
  date: string,
): Promise<void> {
  await db
    .insert(checkIns)
    .values({ habitId, date, status: "done" })
    .onConflictDoUpdate({
      target: [checkIns.habitId, checkIns.date],
      set: { status: "done" },
    });
}

/** Safe to repeat: without a check-in there is nothing to remove. */
export async function removeCheckIn(
  db: Database,
  habitId: number,
  date: string,
): Promise<void> {
  await db
    .delete(checkIns)
    .where(and(eq(checkIns.habitId, habitId), eq(checkIns.date, date)));
}
