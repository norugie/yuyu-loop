import { expect, it } from "vitest";
import { addDays, firstDayOf, weekdayOf } from "./weekdays.ts";

it.each([
  ["2026-12-24", 4], // Thursday
  ["2026-12-26", 6],
  ["2026-12-27", 0], // Sunday
  ["2026-12-31", 4],
  ["2027-01-01", 5],
  ["2028-02-29", 2], // a leap day
  ["2028-03-01", 3],
])("knows the weekday of %s", (date, weekday) => {
  expect(weekdayOf(date)).toBe(weekday);
});

it.each<[string, string, number[]]>([
  ["2026-12-24", "2026-12-24", [0, 1, 2, 3, 4, 5, 6]],
  ["2026-12-24", "2026-12-24", [1, 4]],
  ["2026-12-24", "2026-12-28", [1]],
  ["2026-12-24", "2026-12-27", [0, 1]],
  ["2026-12-24", "2026-12-30", [3]],
  ["2026-12-27", "2027-01-02", [6]],
  ["2028-02-28", "2028-02-29", [2]],
])("from %s, the first day is %s for weekdays %j", (from, first, weekdays) => {
  expect(firstDayOf(weekdays, from)).toBe(first);
});

it.each([
  ["2026-12-31", 1, "2027-01-01"],
  ["2027-01-01", -1, "2026-12-31"],
  ["2028-03-01", -1, "2028-02-29"],
  // The clocks change on these days in much of North America and Europe
  ["2027-03-13", 1, "2027-03-14"],
  ["2027-03-14", 1, "2027-03-15"],
  ["2027-03-29", -1, "2027-03-28"],
  ["2027-11-08", -1, "2027-11-07"],
  ["2027-11-07", -1, "2027-11-06"],
])("counts %s and %i days as %s", (date, days, expected) => {
  expect(addDays(date, days)).toBe(expected);
});
