import { expect, it } from "vitest";
import { strengthOf } from "./strength";

it.each([
  // Nothing due, or everything skipped
  [0, 0, 0],
  [0, 1, 0],
  [0, 9, 0],
  // The first third
  [1, 100, 1],
  [1, 4, 1],
  [33, 100, 1],
  // From a third on
  [1, 3, 2],
  [1, 2, 2],
  [65, 99, 2],
  // From two thirds on
  [2, 3, 3],
  [3, 4, 3],
  [99, 100, 3],
  // Only everything is the strongest
  [1, 1, 4],
  [100, 100, 4],
])("AC18.1: %i of %i done has strength %i", (done, counted, strength) => {
  expect(strengthOf({ date: "2026-12-24", done, counted })).toBe(strength);
});
