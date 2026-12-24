/**
 * "2026-12-24" becomes "Thursday 24 December". Reading and writing the date in
 * the same time zone keeps it on the same day, wherever the browser is.
 */
export function dayLabel(date: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}
