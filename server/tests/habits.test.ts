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
import { createApp } from "../src/app.ts";
import { createDatabase, type Database } from "../src/db/connection.ts";
import { checkIns, habits } from "../src/db/schema.ts";
import { createLogger } from "../src/logging.ts";
import { dayAt } from "../src/today.ts";
import { clearTables, createTestDatabase } from "./test-database.ts";

let db: Database;
let now: Date;
let rawLogs: string;
beforeAll(async () => {
  db = await createTestDatabase();
});
beforeEach(async () => {
  await clearTables(db);
  now = new Date("2026-12-24T20:00:00Z");
  rawLogs = "";
});
afterAll(() => db?.$client.end());

const today = "2026-12-24";
const tomorrow = "2026-12-25";

function api(database = db) {
  const logger = createLogger("trace", {
    write: (line) => {
      rawLogs += line;
    },
  });
  return request(
    createApp(logger, database, () => dayAt(now, "America/Vancouver")),
  );
}

async function add(name = "Stretch"): Promise<number> {
  const res = await api().post("/api/habits").send({ name }).expect(201);
  return res.body.id;
}
const checkIn = (id: number | string, date = today) =>
  `/api/habits/${id}/check-ins/${date}`;
const statuses = async () =>
  (await api().get("/api/today").expect(200)).body.habits.map(
    (habit: { status: string }) => habit.status,
  );

describe("adding a habit", () => {
  it("AC1.1, AC1.2: saves a daily habit that starts today, and lists it", async () => {
    const res = await api()
      .post("/api/habits")
      .send({ name: "  Read 📚 for 20 minutes " });
    expect(res.status).toBe(201);
    const habit = { id: 1, name: "Read 📚 for 20 minutes", status: "open" };
    expect(res.body).toEqual(habit);

    expect(await db.select().from(habits)).toMatchObject([
      { name: habit.name, scheduleType: "daily", startDate: today },
    ]);
    const list = await api().get("/api/today").expect(200);
    expect(list.body).toEqual({ date: today, habits: [habit] });
  });

  it.each([
    ["no body", undefined, /JSON/],
    ["a list", ["Stretch"], /JSON/],
    ["no name", {}, /name first/],
    ["a number", { name: 5 }, /name first/],
    ["an empty name", { name: "" }, /name first/],
    ["only spaces", { name: " \t\u00a0 " }, /name first/],
    ["only invisible characters", { name: "\u200b\u200d" }, /in the name/],
    ["a null character", { name: "private\u0000" }, /in the name/],
    ["half an emoji", { name: "private\ud83d" }, /in the name/],
    ["a long name", { name: "private".repeat(20) }, /name to 100/],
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
    const [, done, skipped, archived, future] = [
      await add("Open"),
      await add("Done"),
      await add("Skipped"),
      await add("Archived"),
      await add("Future"),
    ];
    await db.insert(checkIns).values([
      { habitId: done, date: today, status: "done" },
      { habitId: skipped, date: today, status: "skipped" },
    ]);
    await db
      .update(habits)
      .set({ archivedAt: now })
      .where(eq(habits.id, archived));
    await db
      .update(habits)
      .set({ startDate: tomorrow })
      .where(eq(habits.id, future));

    const { body } = await api().get("/api/today");
    expect(body.habits).toEqual([
      { id: 1, name: "Open", status: "open" },
      { id: 2, name: "Done", status: "done" },
      { id: 3, name: "Skipped", status: "skipped" },
    ]);
  });

  it("AC2.8: starts a new open day at midnight in the configured time zone", async () => {
    const id = await add();
    await api().put(checkIn(id)).send({}).expect(204);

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
      api().put(checkIn(id)).expect(204),
      api().put(checkIn(id)).expect(204),
    ]);
    await api().put(checkIn(id)).expect(204);
    expect(await statuses()).toEqual(["done", "open"]);
    expect(await db.$count(checkIns)).toBe(1);
  });

  it("AC2.4: undoes a check-in for that day only, and can be repeated", async () => {
    const id = await add();
    const yesterday = { habitId: id, date: "2026-12-23", status: "done" };
    await db.insert(checkIns).values(yesterday as typeof checkIns.$inferInsert);
    await api().put(checkIn(id)).expect(204);
    await api().delete(checkIn(id)).expect(204);
    await api().delete(checkIn(id)).expect(204);
    expect(await statuses()).toEqual(["open"]);
    expect(await db.select().from(checkIns)).toMatchObject([yesterday]);
  });

  it("turns a skipped day into done", async () => {
    const id = await add();
    await db
      .insert(checkIns)
      .values({ habitId: id, date: today, status: "skipped" });
    await api().put(checkIn(id)).expect(204);
    expect(await statuses()).toEqual(["done"]);
  });

  describe.each(["put", "delete"] as const)("%s", (method) => {
    it.each(["2026-12-23", tomorrow])(
      "refuses %s, because it isn't today",
      async (date) => {
        const id = await add();
        await db.insert(checkIns).values({ habitId: id, date, status: "done" });
        await api()[method](checkIn(id, date)).expect(409);
        expect(await db.$count(checkIns)).toBe(1);
      },
    );

    it("answers 404 for an unknown or archived habit", async () => {
      const id = await add();
      await db.update(habits).set({ archivedAt: now });
      await api()[method](checkIn(id)).expect(404);
      await api()[method](checkIn(99)).expect(404);
      expect(await db.$count(checkIns)).toBe(0);
    });

    it.each([
      ["private", today],
      ["0", today],
      ["1.5", today],
      ["-1", today],
      ["2147483648", today],
      ["1", "2026-02-30"],
      ["1", "private"],
    ])("answers 400 for habit %s on %s", async (id, date) => {
      const res = await api()[method](checkIn(id, date));
      expect(res.status).toBe(400);
      expect(res.text).not.toContain("private");
    });
  });
});

it("AC15.1, AC15.3: logs the route patterns, never a name, a date or an id", async () => {
  const id = await add("private-habit");
  await api().get("/api/today");
  await api().put(checkIn(id));
  await api().delete(checkIn(id));
  await api().post("/api/habits").send({ name: "private\u0000" });

  const lines = () => rawLogs.trim().split("\n");
  await vi.waitFor(() => expect(lines()).toHaveLength(5));
  expect(
    lines().map((line) => {
      const { method, route, status } = JSON.parse(line);
      return `${method} ${route} ${status}`;
    }),
  ).toEqual([
    "POST /api/habits 201",
    "GET /api/today 200",
    "PUT /api/habits/:id/check-ins/:date 204",
    "DELETE /api/habits/:id/check-ins/:date 204",
    "POST /api/habits 400",
  ]);
  expect(rawLogs).not.toMatch(/private|check-ins\/2026/);
});

it("AC15.3: answers 500 while the database is down, without names in the logs", async () => {
  const down = createDatabase(
    "postgres://someone:hunter2@127.0.0.1:1/private",
    createLogger("silent"),
  );
  const answers = [
    await api(down).get("/api/today"),
    await api(down).post("/api/habits").send({ name: "private-habit" }),
    await api(down).put(checkIn(1)),
    await api(down).delete(checkIn(1)),
  ];
  for (const { status, body } of answers) {
    expect(status).toBe(500);
    expect(body.error).toBe("Something went wrong on the server.");
  }
  expect(rawLogs).toContain("unexpected error");
  expect(rawLogs).not.toMatch(/private|hunter2/);
  await down.$client.end();
});
