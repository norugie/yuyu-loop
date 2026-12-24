import { expect, it } from "vitest";
import { sampleLine } from "./sample-data.ts";

it.each([
  ["nothing done yet", 0, 4, /page is still blank/],
  ["some done", 2, 2, /^Two done already\? I only counted one\./],
  ["all done", 4, 0, /^All of them!/],
  ["nothing due", 0, 0, /^Nothing on the menu today\./],
])("Yuyu's line fits: %s", (_, done, open, line) => {
  expect(sampleLine(done, open)).toMatch(line);
});
