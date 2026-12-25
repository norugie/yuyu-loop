// Calendar days are read and written as UTC, so they never shift by a day,
// wherever the server or the browser is.

/** 0 is Sunday, 6 is Saturday */
export const weekdayOf = (date: string): number => new Date(date).getUTCDay();

/** The day that many days later, or earlier when the number is negative */
export function addDays(date: string, days: number): string {
  const day = new Date(date);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}

/** The month that many months later, or earlier when the number is negative */
export function addMonths(month: string, months: number): string {
  const day = new Date(`${month}-01`);
  day.setUTCMonth(day.getUTCMonth() + months);
  return day.toISOString().slice(0, 7);
}

/** Every day of a month such as "2026-12" */
export function daysOfMonth(month: string): string[] {
  const days: string[] = [];
  for (let date = `${month}-01`; date.startsWith(month); ) {
    days.push(date);
    date = addDays(date, 1);
  }
  return days;
}

/** The first of these weekdays, counting from a day that can be the answer itself */
export function firstDayOf(weekdays: number[], from: string): string {
  const wait = Math.min(
    ...weekdays.map((day) => (day - weekdayOf(from) + 7) % 7),
  );
  return addDays(from, wait);
}
