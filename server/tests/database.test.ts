import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Database } from "../src/db/connection.ts";
import { checkIns, goals, habits } from "../src/db/schema.ts";
import {
  checkedTestUrl,
  clearTables,
  createTestDatabase,
} from "./test-database.ts";

let db: Database;
beforeAll(async () => {
  db = await createTestDatabase();
});
beforeEach(() => clearTables(db));
afterAll(() => db?.$client.end());

const daily = {
  name: "Stretch",
  scheduleType: "daily",
  startDate: "2026-12-24",
} as const;

async function addHabit(values: Partial<typeof habits.$inferInsert> = {}) {
  const [habit] = await db
    .insert(habits)
    .values({ ...daily, ...values })
    .returning();
  if (!habit) throw new Error("no habit returned");
  return habit;
}

const refusedBy = (constraint: string) => ({ cause: { constraint } });

describe("the guard on the test database", () => {
  it.each([
    "postgres://user:hunter2@localhost:5432/yuyuloop_dev",
    "postgres://user:hunter2@localhost:5432/yuyuloop_dev?x=_test",
    "postgres://user:hunter2@localhost:5432/",
    "postgres://user:hunter2@localhost:port/yuyuloop_test",
    "",
    undefined,
  ])("refuses %s", (url) => {
    const check = () => checkedTestUrl(url);
    expect(check).toThrow(/TEST_DATABASE_URL/);
    expect(check).not.toThrow(/hunter2/);
  });
});

it("builds the tables from an empty database", async () => {
  const { rows } = await db.execute(
    sql`select table_name from information_schema.tables where table_schema = 'public' order by table_name`,
  );
  expect(rows.map((row) => row.table_name)).toEqual([
    "check_ins",
    "goals",
    "habits",
  ]);
});

describe("check-ins", () => {
  it("AC2.5: refuses a second check-in for the same habit and date", async () => {
    const { id: habitId } = await addHabit();
    const checkIn = { habitId, date: "2026-12-24", status: "done" } as const;
    await db.insert(checkIns).values(checkIn);

    await expect(
      db.insert(checkIns).values({ ...checkIn, status: "skipped" }),
    ).rejects.toMatchObject(refusedBy("check_ins_habit_id_date_unique"));
    expect(await db.select().from(checkIns)).toMatchObject([checkIn]);
  });

  it("allows the same date for another habit, and another date for the same habit", async () => {
    const first = await addHabit();
    const second = await addHabit();
    await db.insert(checkIns).values([
      { habitId: first.id, date: "2026-12-24", status: "done" },
      { habitId: second.id, date: "2026-12-24", status: "done" },
      { habitId: first.id, date: "2026-12-25", status: "done" },
    ]);
    expect(await db.$count(checkIns)).toBe(3);
  });

  it("refuses to delete a habit that has check-ins", async () => {
    const { id } = await addHabit();
    await db
      .insert(checkIns)
      .values({ habitId: id, date: "2026-12-24", status: "done" });
    await expect(
      db.delete(habits).where(eq(habits.id, id)),
    ).rejects.toMatchObject(refusedBy("check_ins_habit_id_habits_id_fk"));
  });
});

describe("habits", () => {
  it.each<Partial<typeof habits.$inferInsert>>([
    { scheduleType: "daily" },
    { scheduleType: "weekdays", weekdays: [0, 6] },
    { scheduleType: "weekly", weeklyTarget: 1 },
    { scheduleType: "weekly", weeklyTarget: 7 },
  ])("accepts %j", async (schedule) => {
    expect(await addHabit(schedule)).toMatchObject(schedule);
  });

  const weekdaysRule = "habits_weekdays_fit_schedule";
  const targetRule = "habits_weekly_target_fits_schedule";
  it.each<[string, Partial<typeof habits.$inferInsert>]>([
    [weekdaysRule, { scheduleType: "weekdays" }],
    [weekdaysRule, { scheduleType: "weekdays", weekdays: [] }],
    [weekdaysRule, { scheduleType: "weekdays", weekdays: [7] }],
    [weekdaysRule, { scheduleType: "weekdays", weekdays: [1, -1] }],
    [weekdaysRule, { scheduleType: "daily", weekdays: [1] }],
    [targetRule, { scheduleType: "weekly" }],
    [targetRule, { scheduleType: "weekly", weeklyTarget: 0 }],
    [targetRule, { scheduleType: "weekly", weeklyTarget: 8 }],
    [targetRule, { scheduleType: "daily", weeklyTarget: 3 }],
    ["habits_name_not_blank", { name: " \t\n" }],
  ])("%s refuses %j", async (constraint, values) => {
    await expect(addHabit(values)).rejects.toMatchObject(refusedBy(constraint));
  });
});

describe("goals", () => {
  it("keeps decimals and calendar dates as they were given", async () => {
    const goal = { title: "Run", targetNumber: 2.5, targetDate: "2027-01-01" };
    const [saved] = await db.insert(goals).values(goal).returning();
    expect(saved).toMatchObject({
      ...goal,
      currentNumber: 0,
      achievedOn: null,
    });
  });

  it.each([
    ["goals_title_not_blank", { title: "  " }],
    ["goals_target_number_above_zero", { title: "Run", targetNumber: 0 }],
  ])("%s refuses %j", async (constraint, values) => {
    await expect(db.insert(goals).values(values)).rejects.toMatchObject(
      refusedBy(constraint),
    );
  });

  it("AC8.7: deleting a goal keeps its habit and check-ins", async () => {
    const [goal] = await db.insert(goals).values({ title: "Move" }).returning();
    const habit = await addHabit({ goalId: goal?.id });
    expect(habit.goalId).toBe(goal?.id);
    await db
      .insert(checkIns)
      .values({ habitId: habit.id, date: "2026-12-24", status: "done" });

    await db.delete(goals);

    expect(await db.select().from(habits)).toEqual([
      { ...habit, goalId: null },
    ]);
    expect(await db.$count(checkIns)).toBe(1);
  });
});
