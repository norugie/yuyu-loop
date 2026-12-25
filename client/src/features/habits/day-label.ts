import { addDays } from "../../../../shared/weekdays";

// Reading and writing the date in the same time zone keeps it on the same day,
// wherever the browser is.
const format = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );

/** "2026-12-24" becomes "Thursday 24 December", with the year if it isn't this year. */
export const dayLabel = (date: string, today: string) =>
  format(date, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: date.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric",
  });

/** The heading of a day, such as "Today's menu" or "Monday's menu" */
export function dayTitle(date: string, today: string): string {
  if (date === today) return "Today's menu";
  if (date === addDays(today, -1)) return "Yesterday's menu";
  return `${weekdayLabel(date)}'s menu`;
}

/** "2026-12-24" becomes "Thursday". */
export const weekdayLabel = (date: string) => format(date, { weekday: "long" });

/** "2026-12" becomes "December 2026". */
export const monthLabel = (month: string) =>
  format(`${month}-01`, { month: "long", year: "numeric" });

export const dayCount = (days: number) =>
  days === 1 ? "1 day" : `${days} days`;
