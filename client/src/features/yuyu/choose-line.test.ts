import { expect, it } from "vitest";
import { chooseLine } from "./choose-line";
import { yuyuLines } from "./lines";

it.each([
  ["nothing due", 0, 0, /^Nothing on the menu today\./],
  ["nothing done", 0, 4, /page is still blank/],
  ["some done", 2, 4, /^Two done already\? I only counted one\./],
  ["many done", 9, 12, /^9 done already\? I only counted 8\./],
  ["all done", 4, 4, /^All of them!/],
])("AC4.1: Yuyu's line fits %s", (_, done, due, line) => {
  expect(chooseLine(yuyuLines, { done, due })).toMatch(line);
});

it("AC16.8: has a line of its own for each empty page", () => {
  expect(chooseLine(yuyuLines, "goals")).toMatch(/scroll/);
  expect(chooseLine(yuyuLines, "journal")).toMatch(/diary/);
});
