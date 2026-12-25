import { eq } from "drizzle-orm";
import type { MonthAnswer } from "../../../../shared/habits.ts";
import { daysOfMonth } from "../../../../shared/weekdays.ts";
import type { Database } from "../../db/connection.ts";
import { habitSchedules } from "../../db/schema.ts";
import { findCheckIns } from "./habits.ts";
import { firstDayIn, progressOn, stateOn } from "./progress.ts";

/** Gives the reason when there is nothing to show. */
export async function showMonth(
  db: Database,
  { id, month }: { id: number; month: string },
  today: string,
): Promise<MonthAnswer | "unknown" | "not started"> {
  const history = await db
    .select()
    .from(habitSchedules)
    .where(eq(habitSchedules.habitId, id));
  const firstDay = firstDayIn(history);
  if (!firstDay) return "unknown";
  if (month < firstDay.slice(0, 7)) return "not started";

  const checkIns = (await findCheckIns(db, today, id)).get(id) ?? new Map();
  const { longest, last30 } = progressOn(today, history, checkIns);
  return {
    month,
    firstDay,
    days: daysOfMonth(month).map((date) => ({
      date,
      state: stateOn(date, today, history, checkIns),
    })),
    longestStreak: longest,
    last30: last30 ?? null,
  };
}
