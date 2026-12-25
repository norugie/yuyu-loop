// Reading and writing the date in the same time zone keeps it on the same day,
// wherever the browser is.
const format = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );

/** "2026-12-24" becomes "Thursday 24 December". */
export const dayLabel = (date: string) =>
  format(date, { weekday: "long", day: "numeric", month: "long" });

/** "2026-12-24" becomes "Thursday". */
export const weekdayLabel = (date: string) => format(date, { weekday: "long" });
