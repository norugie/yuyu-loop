import { formatDate, yearIfOther } from "@/dates";
import { addDays } from "../../../../shared/weekdays";

/** "2026-12-24" becomes "Thursday 24 December", with the year if it isn't this year. */
export const dayLabel = (date: string, today: string) =>
  formatDate(date, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: yearIfOther(date, today),
  });

/** The heading of a day, such as "Today's menu" or "Monday's menu" */
export function dayTitle(date: string, today: string): string {
  if (date === today) return "Today's menu";
  if (date === addDays(today, -1)) return "Yesterday's menu";
  return `${weekdayLabel(date)}'s menu`;
}

/** "2026-12-24" becomes "Thursday". */
export const weekdayLabel = (date: string) =>
  formatDate(date, { weekday: "long" });

export const dayCount = (days: number) =>
  days === 1 ? "1 day" : `${days} days`;
