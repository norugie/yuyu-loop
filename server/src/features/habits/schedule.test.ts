import { describe, expect, it } from "vitest";
import { type Schedule, scheduleOn } from "./schedule.ts";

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
