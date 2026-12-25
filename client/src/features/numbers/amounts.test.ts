import { describe, expect, it } from "vitest";
import { fromFields, inWords, toFields } from "./amounts";

it.each([
  ["water", 0, "0 glasses"],
  ["water", 1, "1 glass"],
  ["steps", 10_000, "10,000 steps"],
  ["focus", 0, "0 min"],
  ["focus", 59, "59 min"],
  ["focus", 60, "1 h"],
  ["focus", 150, "2 h 30 min"],
] as const)("writes %s %i as %s", (kind, amount, text) => {
  expect(inWords(kind, amount)).toBe(text);
});

describe("AC17.3: what is typed", () => {
  it.each([
    ["8240", 8240],
    [" 8,240 ", 8240],
    ["200 000", 200_000],
    ["0", 0],
    ["-5", -5],
    ["8.5", Number.NaN],
    ["8,5", Number.NaN],
    ["8,24", Number.NaN],
    ["1e3", Number.NaN],
    ["", Number.NaN],
    ["many", Number.NaN],
  ])("%j steps is %d", (typed, amount) => {
    expect(fromFields("steps", [typed])).toBe(amount);
  });

  it.each([
    ["1", "30", 90],
    ["", "45", 45],
    ["2", "", 120],
    ["0", "90", 90],
    ["1.5", "", Number.NaN],
    ["", "", Number.NaN],
    ["-1", "90", -1],
  ])("%j hours and %j minutes is %d minutes", (hours, minutes, amount) => {
    expect(fromFields("focus", [hours, minutes])).toBe(amount);
  });

  it("is read back as it is shown", () => {
    for (const amount of [0, 45, 60, 1440]) {
      expect(fromFields("focus", toFields("focus", amount))).toBe(amount);
    }
  });
});
