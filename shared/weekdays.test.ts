import { expect, it } from "vitest";
import { firstDayOf, weekdayOf } from "./weekdays.ts";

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
