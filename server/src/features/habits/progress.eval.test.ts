import { readFileSync } from "node:fs";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import type { CheckInStatus } from "../../../../shared/habits.ts";
import { addDays, weekdayOf } from "../../../../shared/weekdays.ts";
import { progressOn } from "./progress.ts";
import type { Schedule } from "./schedule.ts";

// Runs every example of progress.eval.md, which also explains how to read them.
// Here, a mistake in how a row is written is an error, never a skipped row.

const weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const everyDay = [0, 1, 2, 3, 4, 5, 6];
const checkInOf: Record<string, CheckInStatus | undefined> = {
  x: "done",
  "-": "skipped",
  ".": undefined,
  "~": undefined,
};

/** "Mon 2026-05-04" */
function readDate(text: string): string {
  const [name = "", date = ""] = text.split(" ");
  if (weekdayNames[weekdayOf(date)] !== name) throw new Error(`not a ${text}`);
  return date;
}

/** "every day from Mon 2026-05-04, archived from Thu 2026-05-07" */
function readSchedules(text: string): Schedule[] {
  return text.split(", ").map((part) => {
    const [days = "", from = ""] = part.split(" from ");
    const archived = days === "archived";
    const weekdays =
      archived || days === "every day"
        ? everyDay
        : days.split(" ").map((name) => weekdayNames.indexOf(name));
    if (weekdays.includes(-1)) throw new Error(`unknown days: ${days}`);
    return { startDate: readDate(from), weekdays, archived };
  });
}

/** "`xx.x x*30`", with the first mark on the first day and the last one today */
function readMarks(text: string, firstDay: string, today: string) {
  const checkIns = new Map<string, CheckInStatus>();
  let date = firstDay;
  for (const [token, mark = "", times = "1"] of text
    .replaceAll("`", "")
    .matchAll(/([^\s*])(?:\*(\d+))?|\s|./g)) {
    if (token === " ") {
      if (weekdayOf(date) !== 0) throw new Error(`${date} isn't a Sunday`);
      continue;
    }
    if (!(mark in checkInOf)) throw new Error(`unknown mark: ${token}`);
    const checkIn = checkInOf[mark];
    for (let i = 0; i < Number(times); i++) {
      if (checkIn) checkIns.set(date, checkIn);
      date = addDays(date, 1);
    }
  }
  if (date !== addDays(today, 1)) {
    throw new Error(`the marks end before ${date}, not on ${today}`);
  }
  return checkIns;
}

const file = readFileSync(
  new URL("./progress.eval.md", import.meta.url),
  "utf8",
);
const [, examples = ""] = file.split("## Examples");
const rows = examples
  .split("\n")
  .filter((line) => line.startsWith("|"))
  .slice(2) // the header and the line under it
  .map((line) => line.split("|").map((cell) => cell.trim()));

// Vancouver changed its clocks in some of the examples.
beforeAll(() => vi.stubEnv("TZ", "America/Vancouver"));
afterAll(() => vi.unstubAllEnvs());

it.each(rows)("E1: %s%s", (...row) => {
  expect(row).toHaveLength(10);
  const [, , schedule = "", marks = "", day = "", ...answers] = row;
  const today = readDate(day);
  const history = readSchedules(schedule);
  const checkIns = readMarks(marks, history[0]?.startDate ?? "", today);

  const { streak, longest, last30 } = progressOn(today, history, checkIns);
  expect({
    streak: String(streak),
    longest: String(longest),
    last30: last30 ? `${last30.done} of ${last30.counted}` : "none",
  }).toEqual({ streak: answers[0], longest: answers[1], last30: answers[2] });
});
