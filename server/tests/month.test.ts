import request from "supertest";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import type { DayState, MonthAnswer } from "../../shared/habits.ts";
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
  request(createApp(recordingLogger().logger, db, () => today)).get(
    `/api/habits/${path}`,
  );

type Schedule = [startDate: string, weekdays: number[], archived?: boolean];

async function save(
  schedules: Schedule[],
  days: Record<string, "done" | "skipped"> = {},
): Promise<number> {
  const [habit] = await db
    .insert(habits)
    .values({ name: "Draw" })
    .returning({ id: habits.id });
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
  return habitId;
}
async function show(id: number, month: string): Promise<MonthAnswer> {
  return (await get(`${id}/months/${month}`).expect(200)).body;
}
/** The days of the month that are in a state, as numbers */
const daysThatAre = ({ days }: MonthAnswer, state: DayState) =>
  days.filter((day) => day.state === state).map((d) => Number(d.date.slice(8)));

it("AC3.7: gives every day of the month its state, and the numbers", async () => {
  const id = await save([["2026-12-20", everyDay]], {
    "2026-12-20": "done",
    "2026-12-21": "done",
    "2026-12-23": "skipped",
  });
  await save([["2026-12-01", everyDay]], { "2026-12-05": "done" });
  const answer = await show(id, "2026-12");
  expect(answer).toMatchObject({
    month: "2026-12",
    firstDay: "2026-12-20",
    progress: { streak: 0, longest: 2, last30: { done: 2, counted: 3 } },
  });
  expect(answer.days).toHaveLength(31);
  expect(answer.days[0]).toEqual({ date: "2026-12-01", state: "notDue" });
  expect(daysThatAre(answer, "notDue")).toHaveLength(19);
  expect(daysThatAre(answer, "done")).toEqual([20, 21]);
  expect(daysThatAre(answer, "missed")).toEqual([22]);
  expect(daysThatAre(answer, "skipped")).toEqual([23]);
  expect(daysThatAre(answer, "open")).toEqual([24]);
  expect(daysThatAre(answer, "future")).toEqual([25, 26, 27, 28, 29, 30, 31]);
});

it("AC1.8: follows the schedule of each day when it changed in the month", async () => {
  // Every day at first, only Mondays from Thursday the 10th
  const id = await save(
    [
      ["2026-12-07", everyDay],
      ["2026-12-10", [1]],
    ],
    { "2026-12-11": "done" },
  );
  const answer = await show(id, "2026-12");
  expect(daysThatAre(answer, "missed")).toEqual([7, 8, 9, 14, 21]);
  expect(daysThatAre(answer, "done")).toEqual([11]); // not due, but ticked
  expect(daysThatAre(answer, "open")).toEqual([]); // today isn't a Monday
});

it("works for an archived habit, whose archived days aren't due", async () => {
  const id = await save(
    [
      ["2026-12-20", everyDay],
      ["2026-12-22", everyDay, true],
    ],
    { "2026-12-21": "done", "2026-12-22": "done" },
  );
  const answer = await show(id, "2026-12");
  expect(daysThatAre(answer, "missed")).toEqual([20]);
  expect(daysThatAre(answer, "done")).toEqual([21]);
  expect(answer.progress.last30).toEqual({ done: 1, counted: 2 });
});

it("gives no rate when no day counts", async () => {
  const id = await save([[today, everyDay]]);
  expect(await show(id, "2026-12")).toMatchObject({
    progress: { streak: 0, longest: 0, last30: null },
  });
});

it.each([
  ["2026-02", 28],
  ["2028-02", 29],
  ["2026-04", 30],
  ["2027-12", 31],
])("%s has %i days", async (month, length) => {
  today = "2028-03-01";
  const id = await save([["2026-01-31", everyDay]]);
  const { days } = await show(id, month);
  expect(days).toHaveLength(length);
  expect(days[0]?.date).toBe(`${month}-01`);
  expect(days.at(-1)?.date).toBe(`${month}-${length}`);
});

it("refuses months that haven't come, or from before the habit", async () => {
  const id = await save([["2026-11-30", everyDay]]);
  await get(`${id}/months/2027-01`).expect(409);
  await get(`${id}/months/2026-11`).expect(200);
  await get(`${id}/months/2026-10`).expect(409);
  today = "2027-01-01";
  await get(`${id}/months/2027-01`).expect(200);
});

it("refuses a habit or a month that doesn't exist", async () => {
  const id = await save([[today, everyDay]]);
  await get(`${id + 1}/months/2026-12`).expect(404);
  for (const path of [
    "2026-13",
    "2026-00",
    "0000-01",
    "2026-1",
    "x",
    "2026-12-01",
  ]) {
    await get(`${id}/months/${path}`).expect(400);
  }
  await get("0/months/2026-12").expect(400);
  await get("x/months/2026-12").expect(400);
});
