// Reading and writing the date in the same time zone keeps it on the same day,
// wherever the browser is.
export const formatDate = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );

/** Shows the year only if it isn't this year */
export const yearIfOther = (date: string, today: string) =>
  date.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric";

/** From 0 (Sunday) to 6 (Saturday), as the server numbers them */
export const weekdayNames = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export const shortName = (name: string) => name.slice(0, 2);
