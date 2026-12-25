import { readFileSync } from "node:fs";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import type { CheckInStatus } from "../../../../shared/habits.ts";
import { addDays, weekdayOf } from "../../../../shared/weekdays.ts";
import { progressOn } from "./progress.ts";
import { placeOn, type Schedule, scheduleOn } from "./schedule.ts";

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
  const [name = "", date = "", ...rest] = text.split(" ");
  if (rest.length > 0 || weekdayNames[weekdayOf(date)] !== name)
    throw new Error(`not a ${text}`);
  return date;
}

/** "every day from Mon 2026-05-04, archived from Thu 2026-05-07" */
function readSchedules(text: string): Schedule[] {
  return text.split(", ").map((part) => {
    const [days = "", from = "", ...rest] = part.split(" from ");
    if (rest.length > 0) throw new Error(`a comma is missing: ${part}`);
    const archived = days === "archived";
    const weekdays =
      archived || days === "every day"
        ? everyDay
        : days.split(" ").map((name) => weekdayNames.indexOf(name));
    if (weekdays.includes(-1)) throw new Error(`unknown days: ${days}`);
    return { startDate: readDate(from), weekdays, archived };
  });
}

/** "." is only for days that are due, and "~" only for days that aren't. */
function checkOpenMark(mark: string, date: string, history: Schedule[]) {
  const schedule = scheduleOn(history, date);
  const isDue = schedule && placeOn(date, schedule, undefined) === "due";
  if (isDue !== (mark === ".")) throw new Error(`wrong mark on ${date}`);
}

/** "`xx.x x*30`", with the first mark on the first day and the last one today */
function readMarks(text: string, history: Schedule[], today: string) {
  const marks = text
    .replaceAll("`", "")
    .replace(/(.)\*(\d+)/g, (_, mark, times) => mark.repeat(Number(times)));
  const checkIns = new Map<string, CheckInStatus>();
  let date = history[0]?.startDate ?? "";
  for (const mark of marks) {
    if (mark === " ") {
      if (weekdayOf(date) !== 0) throw new Error(`${date} isn't a Sunday`);
      continue;
    }
    if (!(mark in checkInOf)) throw new Error(`unknown mark: ${mark}`);
    const checkIn = checkInOf[mark];
    if (checkIn) checkIns.set(date, checkIn);
    else checkOpenMark(mark, date, history);
    date = addDays(date, 1);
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
// Every line after the heading has to be a row, so none is left out by mistake.
const [, ...examples] = file.split("## Examples\n");
const rows = examples
  .join("")
  .split("\n")
  .filter((line) => line.trim() !== "")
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
  const checkIns = readMarks(marks, history, today);

  const { streak, longest, last30 } = progressOn(today, history, checkIns);
  expect({
    streak: String(streak),
    longest: String(longest),
    last30: last30 ? `${last30.done} of ${last30.counted}` : "none",
  }).toEqual({ streak: answers[0], longest: answers[1], last30: answers[2] });
});
