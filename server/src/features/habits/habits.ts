import { and, asc, eq, isNull, lte } from "drizzle-orm";
import type { SavedHabit } from "../../../../shared/habits.ts";
import type { Database } from "../../db/connection.ts";
import { checkIns, habits } from "../../db/schema.ts";

/** The habits due on a day. Every habit is daily until task 3.1. */
export async function listDue(
  db: Database,
  date: string,
): Promise<SavedHabit[]> {
  const rows = await db
    .select({ id: habits.id, name: habits.name, status: checkIns.status })
    .from(habits)
    .leftJoin(
      checkIns,
      and(eq(checkIns.habitId, habits.id), eq(checkIns.date, date)),
    )
    .where(and(isNull(habits.archivedAt), lte(habits.startDate, date)))
    .orderBy(asc(habits.id));
  return rows.map((row) => ({ ...row, status: row.status ?? "open" }));
}

export async function addDaily(
  db: Database,
  name: string,
  startDate: string,
): Promise<SavedHabit> {
  const [habit] = await db
    .insert(habits)
    .values({ name, scheduleType: "daily", startDate })
    .returning({ id: habits.id, name: habits.name });
  if (!habit) throw new Error("the new habit wasn't returned");
  return { ...habit, status: "open" };
}

/** False for an unknown or archived habit. */
export async function isActive(db: Database, id: number): Promise<boolean> {
  const active = and(eq(habits.id, id), isNull(habits.archivedAt));
  return (await db.$count(habits, active)) > 0;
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
