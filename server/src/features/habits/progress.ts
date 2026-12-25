import type { CheckInStatus, DayState } from "../../../../shared/habits.ts";
import { addDays } from "../../../../shared/weekdays.ts";
import { placeOn, type Schedule, scheduleOn } from "./schedule.ts";

interface Progress {
  /** The current run of days done, 0 or more */
  streak: number;
  longest: number;
  /** Out of the counted days in the last 30. None if there are no such days. */
  last30?: { done: number; counted: number };
}

type CheckIns = ReadonlyMap<string, CheckInStatus>;

/** What a day was for a habit. The calendar and the numbers both follow this. */
export function stateOn(
  date: string,
  today: string,
  history: Schedule[],
  checkIns: CheckIns,
): DayState {
  // Dates such as "2026-12-24" sort the same as text and as days.
  if (date > today) return "future";
  const checkIn = checkIns.get(date);
  const schedule = scheduleOn(history, date);
  if (!schedule || placeOn(date, schedule, checkIn) !== "due") return "notDue";
  return checkIn ?? (date === today ? "open" : "missed");
}

export const firstDayIn = (history: Schedule[]): string | undefined =>
  history.map(({ startDate }) => startDate).sort()[0];

/**
 * The days that were either done or missed, oldest first. Skipped days and an
 * open today are neither, so they are left out.
 */
function decidedDays(today: string, history: Schedule[], checkIns: CheckIns) {
  const days: { date: string; done: boolean }[] = [];
  const firstDay = firstDayIn(history);
  if (!firstDay) return days;
  for (let date = firstDay; date <= today; date = addDays(date, 1)) {
    const state = stateOn(date, today, history, checkIns);
    if (state === "done" || state === "missed") {
      days.push({ date, done: state === "done" });
    }
  }
  return days;
}

/** Follows the rules of PRD.md, F3. The eval in progress.eval.md checks them. */
export function progressOn(
  today: string,
  history: Schedule[],
  checkIns: CheckIns,
): Progress {
  const days = decidedDays(today, history, checkIns);
  let streak = 0;
  let longest = 0;
  for (const { done } of days) {
    streak = done ? streak + 1 : 0;
    longest = Math.max(longest, streak);
  }
  const rateStart = addDays(today, -29);
  const recent = days.filter(({ date }) => date >= rateStart);
  const done = recent.filter((day) => day.done).length;
  return {
    streak,
    longest,
    last30: recent.length ? { done, counted: recent.length } : undefined,
  };
}
