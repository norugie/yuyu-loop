import { afterEach, expect, it, vi } from "vitest";
import { dayLabel, dayTitle, weekdayLabel } from "./day-label";

afterEach(() => vi.unstubAllEnvs());

it.each(["Pacific/Honolulu", "UTC", "Pacific/Kiritimati"])(
  "shows the same day to a browser in %s",
  (zone) => {
    vi.stubEnv("TZ", zone);
    expect(dayLabel("2026-12-24", "2026-12-24")).toBe("Thursday 24 December");
    expect(weekdayLabel("2026-12-24")).toBe("Thursday");
  },
);

it("adds the year for a day in another year", () => {
  expect(dayLabel("2026-12-31", "2027-01-01")).toBe(
    "Thursday, 31 December 2026",
  );
});

it.each([
  ["2027-01-01", "Today's menu"],
  ["2026-12-31", "Yesterday's menu"],
  ["2026-12-30", "Wednesday's menu"],
  ["2026-12-25", "Friday's menu"],
])("AC2.10: calls the list of %s %s", (date, title) => {
  expect(dayTitle(date, "2027-01-01")).toBe(title);
});
