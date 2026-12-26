import type { DayTotal } from "../../../../shared/month.ts";
import type { Database } from "../../db/connection.ts";
import { habitSchedules } from "../../db/schema.ts";
import { findCheckIns } from "./habits.ts";
import { countedOn } from "./progress.ts";

/** How many habits were done on each day, out of those that count that day */
export async function habitTotals(
  db: Database,
  dates: string[],
): Promise<DayTotal[]> {
  const [first] = dates;
  const last = dates.at(-1);
  if (!first || !last) return [];
  const schedules = await db.select().from(habitSchedules);
  const histories = Map.groupBy(schedules, ({ habitId }) => habitId);
  const checkIns = await findCheckIns(db, last, first);
  return dates.map((date) => {
    const states = [...histories]
      .map(([id, history]) =>
        countedOn(date, history, checkIns.get(id) ?? new Map()),
      )
      .filter((state) => state !== undefined);
    const done = states.filter((state) => state === "done").length;
    return { date, done, counted: states.length };
  });
}
