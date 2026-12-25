import { between, desc, lte } from "drizzle-orm";
import type { DayTotal } from "../../../../shared/month.ts";
import {
  type DayNumber,
  type Measure,
  measures,
  type NumbersAnswer,
} from "../../../../shared/numbers.ts";
import type { Database } from "../../db/connection.ts";
import { dailyNumbers, dailyTargets } from "../../db/schema.ts";

/** Each day's amounts, with the targets that were in force. Dates go in order. */
async function findNumbers(
  db: Database,
  dates: string[],
): Promise<NumbersAnswer[]> {
  const [first] = dates;
  const last = dates.at(-1);
  if (!first || !last) return [];
  const amounts = await db
    .select()
    .from(dailyNumbers)
    .where(between(dailyNumbers.date, first, last));
  // The latest first, so the first one that has started is in force.
  const targets = await db
    .select()
    .from(dailyTargets)
    .where(lte(dailyTargets.startDate, last))
    .orderBy(desc(dailyTargets.startDate));

  const numberOn = (date: string, kind: Measure): DayNumber => ({
    amount:
      amounts.find((row) => row.date === date && row.measure === kind)
        ?.amount ?? 0,
    target:
      targets.find((row) => row.startDate <= date && row.measure === kind)
        ?.target ?? null,
  });
  return dates.map((date) => ({
    date,
    numbers: {
      water: numberOn(date, "water"),
      steps: numberOn(date, "steps"),
      focus: numberOn(date, "focus"),
    },
  }));
}

export async function numbersOn(
  db: Database,
  date: string,
): Promise<NumbersAnswer> {
  const [day] = await findNumbers(db, [date]);
  if (!day) throw new Error("a day always has numbers");
  return day;
}

/** How many targets were reached on each day, out of those in force that day */
export async function targetTotals(
  db: Database,
  dates: string[],
): Promise<DayTotal[]> {
  const days = await findNumbers(db, dates);
  return days.map(({ date, numbers }) => {
    const reached = measures.flatMap((kind) => {
      const { amount, target } = numbers[kind];
      return target === null ? [] : [amount >= target];
    });
    return {
      date,
      done: reached.filter(Boolean).length,
      counted: reached.length,
    };
  });
}

/** Safe to repeat: it is the day's total, not something to add. */
export async function saveAmount(
  db: Database,
  row: { measure: Measure; date: string; amount: number },
): Promise<void> {
  await db
    .insert(dailyNumbers)
    .values(row)
    .onConflictDoUpdate({
      target: [dailyNumbers.measure, dailyNumbers.date],
      set: { amount: row.amount },
    });
}

/** The days before it keep the target they had. */
export async function startTarget(
  db: Database,
  row: { measure: Measure; startDate: string; target: number | null },
): Promise<void> {
  await db
    .insert(dailyTargets)
    .values(row)
    .onConflictDoUpdate({
      target: [dailyTargets.measure, dailyTargets.startDate],
      set: { target: row.target },
    });
}
