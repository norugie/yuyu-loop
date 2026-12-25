import type { CheckInStatus } from "../../../../shared/habits.ts";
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

/**
 * The days that were either done or missed, oldest first. Skipped days and an
 * open today are neither, so they are left out.
 */
function decidedDays(today: string, history: Schedule[], checkIns: CheckIns) {
  const days: { date: string; done: boolean }[] = [];
  // Dates such as "2026-12-24" sort the same as text and as days.
  const [firstDay] = history.map(({ startDate }) => startDate).sort();
  if (!firstDay) return days;
  for (let date = firstDay; date <= today; date = addDays(date, 1)) {
    const checkIn = checkIns.get(date);
    const schedule = scheduleOn(history, date);
    const isDue = schedule && placeOn(date, schedule, checkIn) === "due";
    const isOpenToday = !checkIn && date === today;
    if (isDue && !isOpenToday && checkIn !== "skipped") {
      days.push({ date, done: checkIn === "done" });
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
