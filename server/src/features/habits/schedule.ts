import type { Weekday } from "../../../../shared/habits.ts";

/** What applies to a habit from a day on, until its next schedule starts */
export interface Schedule {
  startDate: string;
  weekdays: number[];
  archived: boolean;
}

/** The latest schedule that starts on or before the day. None before the first. */
export function scheduleOn(
  history: Schedule[],
  date: string,
): Schedule | undefined {
  // Dates such as "2026-12-24" sort the same as text and as days.
  return history
    .filter((schedule) => schedule.startDate <= date)
    .reduce<Schedule | undefined>(
      (latest, next) =>
        latest && latest.startDate > next.startDate ? latest : next,
      undefined,
    );
}

/** 0 is Sunday, 6 is Saturday */
export function weekdayOf(date: string): number {
  return Temporal.PlainDate.from(date).dayOfWeek % 7;
}

/** The first of these weekdays, counting from a day that can be the answer itself */
export function firstDayOf(weekdays: Weekday[], from: string): string {
  const wait = Math.min(
    ...weekdays.map((day) => (day - weekdayOf(from) + 7) % 7),
  );
  return Temporal.PlainDate.from(from).add({ days: wait }).toString();
}
