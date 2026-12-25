import type { CheckInStatus } from "../../../../shared/habits.ts";
import { weekdayOf } from "../../../../shared/weekdays.ts";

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

/**
 * Which list a habit belongs in on a day. A check-in keeps it due, also when the
 * days changed after it was ticked. Only what is due counts for a streak.
 */
export function placeOn(
  date: string,
  { weekdays, archived }: Schedule,
  checkIn: CheckInStatus | undefined,
): "due" | "notDue" | "archived" {
  if (archived) return "archived";
  return checkIn || weekdays.includes(weekdayOf(date)) ? "due" : "notDue";
}
