import request from "supertest";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import type { DayAnswer } from "../../shared/habits.ts";
import type { MonthAnswer } from "../../shared/month.ts";
import { createApp } from "../src/app.ts";
import type { Database } from "../src/db/connection.ts";
import { checkIns, habitSchedules, habits } from "../src/db/schema.ts";
import { recordingLogger } from "./recording-logger.ts";
import { clearTables, createTestDatabase } from "./test-database.ts";

const everyDay = [0, 1, 2, 3, 4, 5, 6];
let db: Database;
let today: string;
beforeAll(async () => {
  db = await createTestDatabase();
});
beforeEach(async () => {
  await clearTables(db);
  today = "2026-12-24"; // a Thursday
});
afterAll(() => db?.$client.end());

const get = (path: string) =>
  request(createApp(recordingLogger().logger, db, () => today)).get(path);
const show = async (month: string): Promise<MonthAnswer> =>
  (await get(`/api/months/${month}`).expect(200)).body;
/** The days on which something counted, such as "24: 1/2" */
const totals = async (month: string) =>
  (await show(month)).days
    .filter(({ counted }) => counted > 0)
    .map((d) => `${Number(d.date.slice(8))}: ${d.done}/${d.counted}`);

type Schedule = [startDate: string, weekdays: number[], archived?: boolean];

async function save(
  schedules: Schedule[],
  days: Record<string, "done" | "skipped"> = {},
) {
  const [habit] = await db.insert(habits).values({ name: "Draw" }).returning();
  const habitId = habit?.id ?? 0;
  await db.insert(habitSchedules).values(
    schedules.map(([startDate, weekdays, archived = false]) => ({
      habitId,
      startDate,
      weekdays,
      archived,
    })),
  );
  const rows = Object.entries(days).map(([date, status]) => ({
    habitId,
    date,
    status,
  }));
  if (rows.length > 0) await db.insert(checkIns).values(rows);
}

it("AC18.1, AC18.2: counts what was done out of what was due", async () => {
  await save([["2026-12-20", everyDay]], {
    "2026-12-20": "done",
    "2026-12-22": "skipped",
    "2026-12-24": "done",
  });
  await save([["2026-12-21", [1, 3, 4]]], {
    "2026-12-21": "done",
    "2026-12-22": "done", // not due, but ticked
    "2026-12-23": "skipped",
  });
  expect(await totals("2026-12")).toEqual([
    "20: 1/1",
    "21: 1/2",
    "22: 1/1",
    "23: 0/1",
    "24: 1/2",
  ]);
});

it("counts nothing on a day on which everything was skipped", async () => {
  await save([["2026-12-23", everyDay]], { "2026-12-23": "skipped" });
  const { days } = await show("2026-12");
  expect(days[22]).toEqual({ date: "2026-12-23", done: 0, counted: 0 });
});

it("follows the schedule of each day when it changed in the month", async () => {
  await save([
    ["2026-12-16", everyDay],
    ["2026-12-18", [1]], // from a Friday on, only Mondays
  ]);
  expect(await totals("2026-12")).toEqual(["16: 0/1", "17: 0/1", "21: 0/1"]);
});

it("leaves out the days a habit was archived, also a tick on one", async () => {
  await save(
    [
      ["2026-12-20", everyDay],
      ["2026-12-22", everyDay, true],
      ["2026-12-24", everyDay],
    ],
    { "2026-12-21": "done", "2026-12-22": "done" },
  );
  expect(await totals("2026-12")).toEqual(["20: 0/1", "21: 1/1", "24: 0/1"]);
});

it("always agrees with the list of each day", async () => {
  await save([["2026-12-01", everyDay]], {
    "2026-12-01": "done",
    "2026-12-05": "skipped",
  });
  await save(
    [
      ["2026-12-03", [1, 2]],
      ["2026-12-09", [4, 5, 6]],
      ["2026-12-15", [4, 5, 6], true],
    ],
    { "2026-12-08": "done", "2026-12-09": "skipped", "2026-12-15": "done" },
  );
  const { days } = await show("2026-12");
  expect(days).toHaveLength(24);
  for (const day of days) {
    const list: DayAnswer = (await get(`/api/days/${day.date}`)).body;
    const counted = list.habits.filter(({ status }) => status !== "skipped");
    expect(day).toEqual({
      date: day.date,
      done: counted.filter(({ status }) => status === "done").length,
      counted: counted.length,
    });
  }
});

it.each([
  ["2026-02", 28],
  ["2028-02", 29],
  ["2026-04", 30],
  ["2027-12", 31],
])("%s has %i days", async (month, length) => {
  today = "2028-03-01";
  await save([["2020-01-01", everyDay]], { [`${month}-${length}`]: "done" });
  const { days } = await show(month);
  expect(days).toHaveLength(length);
  expect(days[0]).toEqual({ date: `${month}-01`, done: 0, counted: 1 });
  expect(days.at(-1)?.done).toBe(1);
});

it("goes up to today, and is empty before the first habit", async () => {
  await save([["2026-12-24", everyDay]]);
  const { days } = await show("2026-12");
  expect(days.at(-1)).toEqual({ date: today, done: 0, counted: 1 });
  expect(await totals("2026-11")).toEqual([]);
  today = "2027-01-01";
  expect((await show("2027-01")).days).toHaveLength(1);
});

it("refuses a month that hasn't come, or doesn't exist", async () => {
  await get("/api/months/2027-01").expect(409);
  for (const month of ["2026-13", "2026-00", "0000-01", "2026-1", "x"]) {
    await get(`/api/months/${month}`).expect(400);
  }
});
