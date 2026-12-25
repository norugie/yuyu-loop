import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Database } from "../src/db/connection.ts";
import {
  checkIns,
  dailyNumbers,
  dailyTargets,
  goals,
  habitSchedules,
  habits,
} from "../src/db/schema.ts";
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

async function addHabit(values: Partial<typeof habits.$inferInsert> = {}) {
  const [habit] = await db
    .insert(habits)
    .values({ name: "Stretch", ...values })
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
    "daily_numbers",
    "daily_targets",
    "goals",
    "habit_schedules",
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
  it("refuses a blank name", async () => {
    await expect(addHabit({ name: " \t\n" })).rejects.toMatchObject(
      refusedBy("habits_name_not_blank"),
    );
  });

  it("AC1.9: refuses the same request id twice, but allows habits without one", async () => {
    const requestId = "11111111-1111-4111-8111-111111111111";
    await addHabit({ requestId });
    await expect(addHabit({ requestId })).rejects.toMatchObject(
      refusedBy("habits_request_id_unique"),
    );
    await addHabit();
    await addHabit();
  });
});

describe("schedules", () => {
  const addSchedule = async (weekdays: number[]) => {
    const { id: habitId } = await addHabit();
    const schedule = { habitId, startDate: "2026-12-24", weekdays };
    await db.insert(habitSchedules).values(schedule);
    return schedule;
  };

  it.each([[[0]], [[6]], [[0, 1, 2, 3, 4, 5, 6]]])(
    "accepts the weekdays %j",
    async (weekdays) => {
      await addSchedule(weekdays);
    },
  );

  it.each([[[]], [[7]], [[-1]], [[1, 1]], [[1, 8]], [[1, null as never]]])(
    "refuses the weekdays %j",
    async (weekdays) => {
      await expect(addSchedule(weekdays)).rejects.toMatchObject(
        refusedBy("habit_schedules_weekdays_valid"),
      );
    },
  );

  it("refuses two schedules of a habit that start on the same day", async () => {
    const schedule = await addSchedule([1]);
    await expect(
      db.insert(habitSchedules).values({ ...schedule, archived: true }),
    ).rejects.toMatchObject(
      refusedBy("habit_schedules_habit_id_start_date_pk"),
    );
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

describe("daily numbers", () => {
  const date = "2026-12-24";

  it.each([
    ["water", 100],
    ["steps", 200_000],
    ["focus", 1440],
  ] as const)(
    "AC17.3: keeps %s within its limits, up to %i",
    async (measure, max) => {
      const amount = (value: number) =>
        db.insert(dailyNumbers).values({ measure, date, amount: value });
      for (const wrong of [-1, max + 1]) {
        await expect(amount(wrong)).rejects.toMatchObject(
          refusedBy("daily_numbers_amount_possible"),
        );
      }
      await amount(max);
      await expect(amount(0)).rejects.toMatchObject(
        refusedBy("daily_numbers_measure_date_pk"),
      );

      const target = (value: number | null, startDate = date) =>
        db.insert(dailyTargets).values({ measure, startDate, target: value });
      for (const wrong of [0, max + 1]) {
        await expect(target(wrong)).rejects.toMatchObject(
          refusedBy("daily_targets_target_possible"),
        );
      }
      await target(max);
      await target(null, "2026-12-25");
    },
  );
});
