import { eq } from "drizzle-orm";
import request from "supertest";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import type { SavedHabit } from "../../shared/habits.ts";
import { createApp } from "../src/app.ts";
import { createDatabase, type Database } from "../src/db/connection.ts";
import { checkIns, habitSchedules, habits } from "../src/db/schema.ts";
import { createLogger } from "../src/logging.ts";
import { dayAt } from "../src/today.ts";
import { recordingLogger } from "./recording-logger.ts";
import { clearTables, createTestDatabase } from "./test-database.ts";

let db: Database;
let now: Date;
let log: ReturnType<typeof recordingLogger>;
beforeAll(async () => {
  db = await createTestDatabase();
});
beforeEach(async () => {
  await clearTables(db);
  now = new Date("2026-12-24T20:00:00Z");
  log = recordingLogger();
});
afterAll(() => db?.$client.end());

const today = "2026-12-24";
const tomorrow = "2026-12-25";

function api(database = db) {
  return request(
    createApp(log.logger, database, () => dayAt(now, "America/Vancouver")),
  );
}

const everyDay = [0, 1, 2, 3, 4, 5, 6];
const thursday = 4; // 24 December 2026 is a Thursday
const friday = 5;
const newHabit = (values = {}) => ({
  requestId: crypto.randomUUID(),
  name: "Stretch",
  weekdays: everyDay,
  ...values,
});

async function add(name = "Stretch", weekdays = everyDay): Promise<number> {
  const res = await api()
    .post("/api/habits")
    .send(newHabit({ name, weekdays }))
    .expect(201);
  return res.body.id;
}

/** Puts a schedule on any day. The app itself only starts one today. */
const addSchedule = (
  habitId: number,
  startDate: string,
  weekdays: number[],
  archived = false,
) =>
  db.insert(habitSchedules).values({ habitId, startDate, weekdays, archived });
const checkIn = (id: number | string, date = today) =>
  `/api/habits/${id}/check-ins/${date}`;
const done = { status: "done" };
const skipped = { status: "skipped" };
const statuses = async () =>
  (await api().get("/api/today").expect(200)).body.habits.map(
    (habit: { status: string }) => habit.status,
  );

describe("adding a habit", () => {
  it("AC1.1, AC1.2: saves a habit that starts today, and lists it", async () => {
    const habit = newHabit({ name: "  Read 📚 for 20 minutes " });
    const res = await api().post("/api/habits").send(habit);
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: 1, firstDay: today });

    expect(await db.select().from(habitSchedules)).toEqual([
      { habitId: 1, startDate: today, weekdays: everyDay, archived: false },
    ]);
    const list = await api().get("/api/today").expect(200);
    expect(list.body).toEqual({
      date: today,
      today,
      firstDay: today,
      habits: [
        {
          id: 1,
          requestId: habit.requestId,
          name: "Read 📚 for 20 minutes",
          weekdays: everyDay,
          status: "open",
          progress: { streak: 0, longest: 0, last30: null },
        },
      ],
      notDue: [],
      archived: [],
    });
  });

  it("AC1.1: says when a habit for other days comes first", async () => {
    const res = await api()
      .post("/api/habits")
      .send(newHabit({ weekdays: [3, 1] }));
    expect(res.body).toEqual({ id: 1, firstDay: "2026-12-28" });
    expect(await db.select().from(habitSchedules)).toMatchObject([
      { weekdays: [1, 3] },
    ]);
    expect(await statuses()).toEqual([]);
  });

  it("AC1.9: saves a repeated request once, also when both arrive together", async () => {
    const habit = newHabit();
    const send = () => api().post("/api/habits").send(habit).expect(201);
    const answers = [...(await Promise.all([send(), send()])), await send()];
    for (const { body } of answers) {
      expect(body).toEqual({ id: answers[0]?.body.id, firstDay: today });
    }
    expect(await db.$count(habits)).toBe(1);
    expect(await db.$count(habitSchedules)).toBe(1);

    await add(habit.name);
    expect(await db.$count(habits)).toBe(2);
  });

  it.each([
    ["no body", undefined, /JSON/],
    ["a list", [newHabit()], /JSON/],
    ["no name", newHabit({ name: undefined }), /name first/],
    ["a number as name", newHabit({ name: 5 }), /name first/],
    ["an empty name", newHabit({ name: "" }), /name first/],
    ["only spaces", newHabit({ name: " \t\u00a0 " }), /name first/],
    ["invisible characters", newHabit({ name: "\u200b\u200d" }), /in the name/],
    ["a null character", newHabit({ name: "private\u0000" }), /in the name/],
    ["half an emoji", newHabit({ name: "private\ud83d" }), /in the name/],
    ["a long name", newHabit({ name: "private".repeat(20) }), /name to 100/],
    ["no weekdays", newHabit({ weekdays: undefined }), /at least one day/],
    ["empty weekdays", newHabit({ weekdays: [] }), /at least one day/],
    ["text as weekdays", newHabit({ weekdays: "private" }), /at least one day/],
    ["the same day twice", newHabit({ weekdays: [1, 1] }), /day only once/],
    ["day 7", newHabit({ weekdays: [1, 7] }), /days must be/],
    ["day -1", newHabit({ weekdays: [-1] }), /days must be/],
    ["half a day", newHabit({ weekdays: [1.5] }), /days must be/],
    ["a day as text", newHabit({ weekdays: ["1"] }), /days must be/],
    ["no request id", newHabit({ requestId: undefined }), /request id/],
    ["a bad request id", newHabit({ requestId: "private" }), /request id/],
  ])("AC1.3: refuses %s and saves nothing", async (_, body, error) => {
    const res = await api().post("/api/habits").send(body);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: expect.stringMatching(error) });
    expect(res.text).not.toContain("private");
    expect(await db.$count(habits)).toBe(0);
  });

  it("accepts a name of exactly 100 characters", async () => {
    await add("a".repeat(100));
  });
});

describe("today's list", () => {
  it("AC2.1: shows open, done and skipped, without archived and future habits", async () => {
    const [, ticked, passed, archived, future] = [
      await add("Open"),
      await add("Done"),
      await add("Skipped"),
      await add("Archived"),
      await add("Future"),
    ];
    await db.insert(checkIns).values([
      { habitId: ticked, date: today, status: "done" },
      { habitId: passed, date: today, status: "skipped" },
    ]);
    await addSchedule(archived, "2026-12-23", everyDay);
    await db
      .update(habitSchedules)
      .set({ archived: true })
      .where(eq(habitSchedules.habitId, archived));
    await db
      .update(habitSchedules)
      .set({ startDate: tomorrow })
      .where(eq(habitSchedules.habitId, future));

    const { body } = await api().get("/api/today");
    expect(body.habits).toMatchObject([
      { id: 1, name: "Open", status: "open" },
      { id: 2, name: "Done", status: "done" },
      { id: 3, name: "Skipped", status: "skipped" },
    ]);
  });

  it("AC1.2: shows a habit only on its days", async () => {
    await add("Thursdays", [thursday]);
    await add("Fridays", [friday]);
    const names = async () =>
      (await api().get("/api/today")).body.habits.map(
        (habit: { name: string }) => habit.name,
      );
    expect(await names()).toEqual(["Thursdays"]);
    now = new Date("2026-12-25T20:00:00Z");
    expect(await names()).toEqual(["Fridays"]);
    now = new Date("2026-12-31T20:00:00Z");
    expect(await names()).toEqual(["Thursdays"]);
  });

  it("AC1.8: follows the schedule in force, and keeps a habit that is already checked in", async () => {
    const yesterday = "2026-12-23";
    const dropped = await add("Dropped today", [friday]);
    const ticked = await add("Ticked, then dropped", [friday]);
    const later = await add("Changes tomorrow", [thursday]);
    await addSchedule(dropped, yesterday, everyDay);
    await addSchedule(ticked, yesterday, everyDay);
    await addSchedule(later, tomorrow, [0]);
    await db
      .insert(checkIns)
      .values({ habitId: ticked, date: today, status: "done" });

    const { body } = await api().get("/api/today");
    expect(body.habits).toMatchObject([
      { id: ticked, name: "Ticked, then dropped", status: "done" },
      { id: later, name: "Changes tomorrow", status: "open" },
    ]);
  });

  it("AC2.8: starts a new open day at midnight in the configured time zone", async () => {
    const id = await add();
    await api().put(checkIn(id)).send(done).expect(204);

    now = new Date("2026-12-25T06:59:59Z");
    expect((await api().get("/api/today")).body.date).toBe(today);
    expect(await statuses()).toEqual(["done"]);

    now = new Date("2026-12-25T07:00:00Z");
    expect((await api().get("/api/today")).body.date).toBe(tomorrow);
    expect(await statuses()).toEqual(["open"]);
  });
});

describe("checking in", () => {
  it("AC2.2, AC2.5: marks a habit done, and repeating it keeps one check-in", async () => {
    const id = await add();
    await add("Another");
    await Promise.all([
      api().put(checkIn(id)).send(done).expect(204),
      api().put(checkIn(id)).send(done).expect(204),
    ]);
    await api().put(checkIn(id)).send(done).expect(204);
    expect(await statuses()).toEqual(["done", "open"]);
    expect(await db.$count(checkIns)).toBe(1);
  });

  it("AC2.4: undoes a check-in for that day only, and can be repeated", async () => {
    const id = await add();
    const yesterday = { habitId: id, date: "2026-12-23", status: "done" };
    await db.insert(checkIns).values(yesterday as typeof checkIns.$inferInsert);
    await api().put(checkIn(id)).send(done).expect(204);
    await api().delete(checkIn(id)).expect(204);
    await api().delete(checkIn(id)).expect(204);
    expect(await statuses()).toEqual(["open"]);
    expect(await db.select().from(checkIns)).toMatchObject([yesterday]);
  });

  it("AC2.3, AC2.5: skips, and switches between skipped and done with one check-in", async () => {
    const id = await add();
    for (const body of [skipped, skipped, done, skipped]) {
      await api().put(checkIn(id)).send(body).expect(204);
      expect(await statuses()).toEqual([body.status]);
    }
    expect(await db.$count(checkIns)).toBe(1);
    await api().delete(checkIn(id)).expect(204);
    expect(await statuses()).toEqual(["open"]);
  });

  it.each([{}, { status: "open" }, { status: "private" }, "private"])(
    "answers 400 for the body %j, and saves nothing",
    async (body) => {
      const id = await add();
      const res = await api().put(checkIn(id)).send(body).expect(400);
      expect(res.text).not.toContain("private");
      expect(await db.$count(checkIns)).toBe(0);
    },
  );

  it("AC2.9: refuses a day the habit isn't due, but allows undoing", async () => {
    const id = await add("Fridays", [friday]);
    await api().put(checkIn(id)).send(done).expect(409);
    expect(await db.$count(checkIns)).toBe(0);
    await api().delete(checkIn(id)).expect(204);

    await db
      .insert(checkIns)
      .values({ habitId: id, date: today, status: "done" });
    await api().put(checkIn(id)).send(done).expect(204);
    await api().delete(checkIn(id)).expect(204);
    expect(await db.$count(checkIns)).toBe(0);
    expect(await statuses()).toEqual([]);
  });

  describe.each(["put", "delete"] as const)("%s", (method) => {
    it("AC2.7: refuses a future day", async () => {
      const id = await add();
      const row = { habitId: id, date: tomorrow, status: "skipped" } as const;
      await db.insert(checkIns).values(row);
      await api()[method](checkIn(id, tomorrow)).send(done).expect(409);
      expect(await db.select().from(checkIns)).toMatchObject([row]);
    });

    it("refuses a day before the habit started", async () => {
      const id = await add();
      await api()[method](checkIn(id, "2026-12-23")).send(done).expect(404);
      expect(await db.$count(checkIns)).toBe(0);
    });

    it("answers 404 for an unknown or archived habit", async () => {
      const id = await add();
      await db.update(habitSchedules).set({ archived: true });
      await api()[method](checkIn(id)).send(done).expect(404);
      await api()[method](checkIn(99)).send(done).expect(404);
      expect(await db.$count(checkIns)).toBe(0);
    });

    it.each([
      ["private", today],
      ["0", today],
      ["1.5", today],
      ["-1", today],
      ["2147483648", today],
      ["1", "2026-02-30"],
      ["1", "0000-01-01"],
      ["1", "private"],
    ])("answers 400 for habit %s on %s", async (id, date) => {
      const res = await api()[method](checkIn(id, date)).send(done);
      expect(res.status).toBe(400);
      expect(res.text).not.toContain("private");
    });
  });
});

it("AC3.5, AC3.6: gives the numbers of every habit today, and none on a past day", async () => {
  // Thursday 24 December is today.
  const save = async (name: string, weekdays: number[], archived?: string) => {
    const [habit] = await db.insert(habits).values({ name }).returning();
    const habitId = habit?.id ?? 0;
    const startDate = "2026-12-17";
    await db.insert(habitSchedules).values({ habitId, startDate, weekdays });
    if (archived) {
      await db
        .insert(habitSchedules)
        .values({ habitId, startDate: archived, weekdays, archived: true });
    }
    await db.insert(checkIns).values([
      { habitId, date: "2026-12-18", status: "done" },
      { habitId, date: "2026-12-19", status: "skipped" },
    ]);
  };
  await save("Due", everyDay);
  await save("Not due", [5]);
  await save("Archived", everyDay, "2026-12-20");
  const shown = (await api().get("/api/today").expect(200)).body;
  const one = { streak: 0, longest: 1 };
  expect(shown.habits[0].progress).toEqual({
    ...one,
    last30: { done: 1, counted: 6 }, // the 17th, 18th and 20th to 23rd
  });
  expect(shown.notDue[0].progress).toEqual({
    streak: 1,
    longest: 1,
    last30: { done: 1, counted: 1 },
  });
  expect(shown.archived[0].progress).toEqual({
    streak: 1,
    longest: 1,
    last30: { done: 1, counted: 2 },
  });
  const past = (await api().get("/api/days/2026-12-18").expect(200)).body;
  expect(past.habits[0].progress).toBeNull();
});

describe("a past day", () => {
  const day = async (date: string) =>
    (await api().get(`/api/days/${date}`).expect(200)).body;
  const next = () => {
    now = new Date("2026-12-25T20:00:00Z"); // Friday
  };

  it("AC2.6: saves on that day only", async () => {
    const id = await add();
    next();
    await api().put(checkIn(id)).send(done).expect(204);
    expect(await day(today)).toEqual({
      date: today,
      today: tomorrow,
      firstDay: today,
      habits: [expect.objectContaining({ id, status: "done" })],
      notDue: [],
      archived: [],
    });
    expect(await statuses()).toEqual(["open"]);
    await api().delete(checkIn(id)).expect(204);
    expect((await day(today)).habits).toMatchObject([{ status: "open" }]);
  });

  it("AC2.6, AC3.8: changes today's streaks, and has none itself", async () => {
    const id = await add();
    await add("Another");
    now = new Date("2026-12-26T20:00:00Z");
    const streaks = async (date: string) =>
      (await day(date)).habits.map(
        (h: SavedHabit) => h.progress?.streak ?? null,
      );
    const saturday = "2026-12-26";
    expect(await streaks(saturday)).toEqual([0, 0]);
    await api().put(checkIn(id, saturday)).send(done).expect(204);
    await api().put(checkIn(id, today)).send(done).expect(204);
    expect(await streaks(saturday)).toEqual([1, 0]);
    await api().put(checkIn(id, tomorrow)).send(done).expect(204);
    expect(await streaks(saturday)).toEqual([3, 0]);
    await api().put(checkIn(id, tomorrow)).send(skipped).expect(204);
    expect(await streaks(saturday)).toEqual([2, 0]);
    await api().delete(checkIn(id, tomorrow)).expect(204);
    expect(await streaks(saturday)).toEqual([1, 0]);
    expect(await streaks(today)).toEqual([null, null]);
  });

  it("AC2.12: saves a tick just after midnight on the day the page showed", async () => {
    const id = await add();
    now = new Date("2026-12-25T07:00:00Z");
    await api().put(checkIn(id, today)).send(done).expect(204);
    expect(await db.select().from(checkIns)).toMatchObject([{ date: today }]);
  });

  it("AC2.10: follows the schedule in force on that day", async () => {
    const id = await add("Thursdays", [thursday]);
    next();
    await api()
      .put(`/api/habits/${id}/weekdays/${tomorrow}`)
      .send({ weekdays: [friday] })
      .expect(204);
    expect(await day(today)).toMatchObject({ habits: [{ weekdays: [4] }] });
    now = new Date("2026-12-31T20:00:00Z"); // The Thursday after
    expect(await day("2026-12-31")).toMatchObject({
      habits: [],
      notDue: [{ id }],
    });
    await api().put(checkIn(id, "2026-12-31")).send(done).expect(409);
    await api().put(checkIn(id, today)).send(skipped).expect(204);
  });

  it("can still be corrected after the habit was archived", async () => {
    const id = await add();
    next();
    await api()
      .put(`/api/habits/${id}/archived/${tomorrow}`)
      .send({ archived: true })
      .expect(204);
    await api().put(checkIn(id)).send(done).expect(204);
    expect((await day(today)).habits).toMatchObject([{ id, status: "done" }]);
    await api().put(checkIn(id, tomorrow)).send(done).expect(404);
  });

  it("AC2.10: has nothing before the first habit", async () => {
    await add();
    await add();
    const empty = { firstDay: today, habits: [], notDue: [], archived: [] };
    expect(await day("2026-12-23")).toMatchObject(empty);
  });

  it("has no first day without habits", async () => {
    expect((await day(today)).firstDay).toBeNull();
  });

  it.each([
    [tomorrow, 409],
    ["2026-02-30", 400],
    ["0000-01-01", 400],
    ["0001-01-01", 200],
    ["private", 400],
  ])("answers %s with %i", async (date, status) => {
    const res = await api().get(`/api/days/${date}`).expect(status);
    expect(res.text).not.toContain("private");
  });
});

it("AC15.1, AC15.3: logs the route patterns, never a name, a date or an id", async () => {
  const id = await add("private-habit");
  await api().get("/api/today");
  await api().put(checkIn(id)).send(done);
  await api().get(`/api/days/${today}`);
  await api().delete(checkIn(id));
  await api()
    .post("/api/habits")
    .send(newHabit({ name: "private\u0000" }));

  await vi.waitFor(() => expect(log.logs()).toHaveLength(6));
  expect(
    log
      .logs()
      .map(({ method, route, status }) => `${method} ${route} ${status}`),
  ).toEqual([
    "POST /api/habits 201",
    "GET /api/today 200",
    "PUT /api/habits/:id/check-ins/:date 204",
    "GET /api/days/:date 200",
    "DELETE /api/habits/:id/check-ins/:date 204",
    "POST /api/habits 400",
  ]);
  expect(log.rawLogs()).not.toMatch(/private|(check-ins|days)\/2026/);
});

it("AC15.3: answers 500 while the database is down, without names in the logs", async () => {
  const down = createDatabase(
    "postgres://someone:hunter2@127.0.0.1:1/private",
    createLogger("silent"),
  );
  const answers = [
    await api(down).get("/api/today"),
    await api(down)
      .post("/api/habits")
      .send(newHabit({ name: "private-habit" })),
    await api(down).put(checkIn(1)).send(done),
    await api(down).get(`/api/days/${today}`),
    await api(down).delete(checkIn(1)),
  ];
  for (const { status, body } of answers) {
    expect(status).toBe(500);
    expect(body.error).toBe("Something went wrong on the server.");
  }
  expect(log.rawLogs()).toContain("unexpected error");
  expect(log.rawLogs()).not.toMatch(/private|hunter2/);
  await down.$client.end();
});
