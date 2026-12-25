// Calendar days are read and written as UTC, so they never shift by a day,
// wherever the server or the browser is.

/** 0 is Sunday, 6 is Saturday */
export const weekdayOf = (date: string): number => new Date(date).getUTCDay();

/** The first of these weekdays, counting from a day that can be the answer itself */
export function firstDayOf(weekdays: number[], from: string): string {
  const wait = Math.min(
    ...weekdays.map((day) => (day - weekdayOf(from) + 7) % 7),
  );
  const day = new Date(from);
  day.setUTCDate(day.getUTCDate() + wait);
  return day.toISOString().slice(0, 10);
}
