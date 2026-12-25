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
