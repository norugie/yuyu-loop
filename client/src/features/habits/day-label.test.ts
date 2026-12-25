import { afterEach, expect, it, vi } from "vitest";
import { dayLabel, weekdayLabel } from "./day-label";

afterEach(() => vi.unstubAllEnvs());

it.each(["Pacific/Honolulu", "UTC", "Pacific/Kiritimati"])(
  "shows the same day to a browser in %s",
  (zone) => {
    vi.stubEnv("TZ", zone);
    expect(dayLabel("2026-12-24")).toBe("Thursday 24 December");
    expect(weekdayLabel("2026-12-24")).toBe("Thursday");
  },
);
