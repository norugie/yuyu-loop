import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { MonthAnswer } from "../../shared/month.ts";
import type { Measure, NumbersAnswer } from "../../shared/numbers.ts";
import { createApp } from "../src/app.ts";
import type { Database } from "../src/db/connection.ts";
import {
  checkIns,
  dailyNumbers,
  dailyTargets,
  habitSchedules,
  habits,
} from "../src/db/schema.ts";
import { recordingLogger } from "./recording-logger.ts";
import { clearTables, createTestDatabase } from "./test-database.ts";

let db: Database;
let today: string;
beforeAll(async () => {
  db = await createTestDatabase();
});
beforeEach(async () => {
  await clearTables(db);
  today = "2026-12-24";
});
afterAll(() => db?.$client.end());

const api = () => request(createApp(recordingLogger().logger, db, () => today));
const putAmount = (kind: string, date: string, amount: unknown) =>
  api().put(`/api/numbers/${kind}/amounts/${date}`).send({ amount });
const putTarget = (kind: string, target: unknown) =>
  api().put(`/api/numbers/${kind}/target`).send({ target });
const numbersOn = async (date = today): Promise<NumbersAnswer["numbers"]> => {
  const { body } = await api().get(`/api/numbers/${date}`).expect(200);
  expect(body.date).toBe(date);
  return body.numbers;
};
/** The days of December on which something counted, such as "24: 1/2" */
const totals = async () => {
  const { body } = await api().get("/api/months/2026-12").expect(200);
  return (body as MonthAnswer).days
    .filter(({ counted }) => counted > 0)
    .map((d) => `${Number(d.date.slice(8))}: ${d.done}/${d.counted}`);
};

describe("the amounts of a day", () => {
  it("AC17.1: start at 0, without targets", async () => {
    const nothing = { amount: 0, target: null };
    expect(await numbersOn()).toEqual({
      water: nothing,
      steps: nothing,
      focus: nothing,
    });
  });

  it("AC17.2: are saved for today and for a past day", async () => {
    await putAmount("water", today, 3).expect(204);
    await putAmount("water", "2026-11-30", 7).expect(204);
    await putAmount("focus", today, 95).expect(204);
    expect(await numbersOn()).toMatchObject({
      water: { amount: 3 },
      steps: { amount: 0 },
      focus: { amount: 95 },
    });
    expect((await numbersOn("2026-11-30")).water.amount).toBe(7);
    expect((await numbersOn("2026-12-23")).water.amount).toBe(0);
  });

  it("AC17.8: are the same after sending one twice, or both at once", async () => {
    await putAmount("water", today, 4).expect(204);
    await putAmount("water", today, 4).expect(204);
    await Promise.all([
      putAmount("water", today, 5).expect(204),
      putAmount("water", today, 5).expect(204),
    ]);
    expect((await numbersOn()).water.amount).toBe(5);
    expect(await db.$count(dailyNumbers)).toBe(1);
    await putAmount("water", today, 0).expect(204);
    expect((await numbersOn()).water.amount).toBe(0);
  });

  it.each([
    ["water", 100],
    ["steps", 200_000],
    ["focus", 1440],
  ])("AC17.3: of %s go from 0 to %i", async (kind, max) => {
    await putAmount(kind, today, max).expect(204);
    await putAmount(kind, today, max + 1).expect(400);
    await putAmount(kind, today, -1).expect(400);
    const saved = await db.select().from(dailyNumbers);
    expect(saved).toEqual([{ measure: kind, date: today, amount: max }]);
  });

  it.each([1.5, "3", null, undefined, [], 1e300])(
    "AC17.3: refuses %j, and says why",
    async (amount) => {
      const res = await putAmount("steps", today, amount).expect(400);
      expect(res.body.error).toMatch(/^(Type a whole number|Keep it to)/);
      expect(await db.$count(dailyNumbers)).toBe(0);
    },
  );

  it("AC17.3: refuses a day to come, a wrong date and another kind", async () => {
    await putAmount("water", "2026-12-25", 1).expect(409);
    await api().get("/api/numbers/2026-12-25").expect(409);
    await putAmount("water", "2026-02-30", 1).expect(400);
    await api().get("/api/numbers/x").expect(400);
    await putAmount("coffee", today, 1).expect(400);
    await putTarget("coffee", 1).expect(400);
    expect(await db.$count(dailyNumbers)).toBe(0);
  });
});

describe("targets", () => {
  it("AC17.4, AC17.5: count from today on, and the days before keep theirs", async () => {
    today = "2026-12-20";
    await putTarget("water", 8).expect(204);
    today = "2026-12-22";
    await putTarget("water", 6).expect(204);
    await putTarget("water", 5).expect(204);
    today = "2026-12-24";
    await putTarget("water", null).expect(204);

    const target = async (date: string) => (await numbersOn(date)).water.target;
    expect(await target("2026-12-19")).toBeNull();
    expect(await target("2026-12-20")).toBe(8);
    expect(await target("2026-12-21")).toBe(8);
    expect(await target("2026-12-22")).toBe(5);
    expect(await target("2026-12-23")).toBe(5);
    expect(await target("2026-12-24")).toBeNull();
    expect((await numbersOn("2026-12-22")).steps.target).toBeNull();
  });

  it.each([0, -1, 101, 2.5, "8", undefined])("refuse %j", async (target) => {
    await putTarget("water", target).expect(400);
    expect(await db.$count(dailyTargets)).toBe(0);
  });
});

describe("AC17.7: the month graph", () => {
  const saveTargets = (rows: [Measure, string, number | null][]) =>
    db.insert(dailyTargets).values(
      rows.map(([measure, startDate, target]) => ({
        measure,
        startDate,
        target,
      })),
    );

  it("counts each target like a habit, done when it was reached", async () => {
    const [habit] = await db
      .insert(habits)
      .values({ name: "Draw" })
      .returning();
    const habitId = habit?.id ?? 0;
    await db.insert(habitSchedules).values({
      habitId,
      startDate: "2026-12-21",
      weekdays: [0, 1, 2, 3, 4, 5, 6],
    });
    await db
      .insert(checkIns)
      .values({ habitId, date: "2026-12-22", status: "done" });
    await saveTargets([
      ["water", "2026-12-20", 8],
      ["steps", "2026-12-22", 5000],
      ["water", "2026-12-23", 4],
      ["steps", "2026-12-24", null],
    ]);
    await putAmount("water", "2026-12-20", 7).expect(204);
    await putAmount("water", "2026-12-21", 8).expect(204);
    await putAmount("water", "2026-12-22", 9).expect(204);
    await putAmount("steps", "2026-12-22", 4999).expect(204);
    await putAmount("water", "2026-12-23", 4).expect(204);
    await putAmount("steps", "2026-12-23", 5000).expect(204);
    await putAmount("steps", "2026-12-24", 9000).expect(204);
    // Without a target, it never counts.
    await putAmount("focus", "2026-12-24", 600).expect(204);
    expect(await totals()).toEqual([
      "20: 0/1",
      "21: 1/2",
      "22: 2/3",
      "23: 2/3",
      "24: 0/2",
    ]);
  });

  it("leaves out a card without a target", async () => {
    await putAmount("water", today, 8).expect(204);
    expect(await totals()).toEqual([]);
  });

  it("shows a correction of a past day", async () => {
    await saveTargets([["focus", "2026-12-23", 60]]);
    expect(await totals()).toEqual(["23: 0/1", "24: 0/1"]);
    await putAmount("focus", "2026-12-23", 60).expect(204);
    expect(await totals()).toEqual(["23: 1/1", "24: 0/1"]);
  });
});
