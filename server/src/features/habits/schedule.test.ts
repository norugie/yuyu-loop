import { describe, expect, it } from "vitest";
import {
  firstDayOf,
  type Schedule,
  scheduleOn,
  weekdayOf,
} from "./schedule.ts";

describe("scheduleOn", () => {
  const everyDay = [0, 1, 2, 3, 4, 5, 6];
  const first = {
    startDate: "2026-01-10",
    weekdays: everyDay,
    archived: false,
  };
  const changed = { startDate: "2026-02-01", weekdays: [1], archived: false };
  const archived = { startDate: "2026-03-01", weekdays: [1], archived: true };
  const restored = { startDate: "2026-12-31", weekdays: [1], archived: false };
  const history = [first, changed, archived, restored];

  it.each<[string, string, Schedule | undefined]>([
    ["before the first", "2026-01-09", undefined],
    ["on the first day", "2026-01-10", first],
    ["the day before a change", "2026-01-31", first],
    ["on the day of a change", "2026-02-01", changed],
    ["between two changes", "2026-02-28", changed],
    ["while archived", "2026-07-01", archived],
    ["the day before a restore", "2026-12-30", archived],
    ["after a restore, in the next year", "2027-01-01", restored],
  ])("AC1.8: %s", (_, date, schedule) => {
    expect(scheduleOn(history, date)).toBe(schedule);
    expect(scheduleOn(history.toReversed(), date)).toBe(schedule);
  });

  it("finds nothing without a history", () => {
    expect(scheduleOn([], "2026-01-10")).toBeUndefined();
  });
});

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

it.each<[string, string, Parameters<typeof firstDayOf>[0]]>([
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
