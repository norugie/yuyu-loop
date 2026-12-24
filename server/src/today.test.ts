import { afterEach, describe, expect, it, vi } from "vitest";
import { dayAt } from "./today.ts";

const vancouver = (moment: string) =>
  dayAt(new Date(moment), "America/Vancouver");

afterEach(() => vi.unstubAllEnvs());

describe("dayAt", () => {
  it.each([
    ["the last second of a winter day", "2025-01-02T07:59:59Z", "2025-01-01"],
    ["midnight in winter", "2025-01-02T08:00:00Z", "2025-01-02"],
    ["the last second of a summer day", "2026-07-02T06:59:59Z", "2026-07-01"],
    ["midnight in summer", "2026-07-02T07:00:00Z", "2026-07-02"],
    ["the last second of a year", "2027-01-01T06:59:59Z", "2026-12-31"],
    // British Columbia stopped changing its clocks in 2026. If this one fails,
    // Node is too old to know that, and winter days would start an hour late.
    ["midnight in winter since 2026", "2026-12-25T07:00:00Z", "2026-12-25"],
  ])("AC2.8: %s", (_, moment, day) => {
    expect(vancouver(moment)).toBe(day);
  });

  // A day that is an hour short or long moves midnight to another UTC hour.
  it.each([
    ["starts", "2025-03-09T08:00:00Z", "2025-03-09"],
    ["23 hours later, is over", "2025-03-10T07:00:00Z", "2025-03-10"],
    ["is almost over", "2025-03-10T06:59:59Z", "2025-03-09"],
  ])("AC2.8: the day the clocks go forward %s", (_, moment, day) => {
    expect(vancouver(moment)).toBe(day);
  });

  it.each([
    ["starts", "2025-11-02T07:00:00Z", "2025-11-02"],
    ["24 hours later, isn't over", "2025-11-03T07:00:00Z", "2025-11-02"],
    ["25 hours later, is over", "2025-11-03T08:00:00Z", "2025-11-03"],
  ])("AC2.8: the day the clocks go back %s", (_, moment, day) => {
    expect(vancouver(moment)).toBe(day);
  });

  it.each(["UTC", "Asia/Tokyo", "Pacific/Honolulu"])(
    "AC2.8: ignores a server that runs in %s",
    (zone) => {
      vi.stubEnv("TZ", zone);
      expect(new Date().getTimezoneOffset()).toBe(
        { UTC: 0, "Asia/Tokyo": -540, "Pacific/Honolulu": 600 }[zone],
      );
      expect(vancouver("2026-12-25T06:59:59Z")).toBe("2026-12-24");
      expect(vancouver("2026-12-25T07:00:00Z")).toBe("2026-12-25");
    },
  );
});
