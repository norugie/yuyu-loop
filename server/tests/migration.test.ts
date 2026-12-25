import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";
import request from "supertest";
import { afterEach, beforeEach, expect, it } from "vitest";
import { createApp } from "../src/app.ts";
import { createDatabase } from "../src/db/connection.ts";
import { applyMigrations } from "../src/db/migrate.ts";
import { createLogger } from "../src/logging.ts";
import { emptyTestDatabase } from "./test-database.ts";

const migrations = fileURLToPath(new URL("../drizzle", import.meta.url));

let url: string;
let client: Client;
beforeEach(async () => {
  url = await emptyTestDatabase();
  client = new Client({ connectionString: url });
  await client.connect();
  await migrateToVersion(1);
});
afterEach(() => client.end());

/**
 * Builds the database as it was after the first few migrations. After one,
 * schedules had no history yet.
 */
async function migrateToVersion(count: number) {
  const folder = await mkdtemp(join(tmpdir(), "yuyu-loop-"));
  await cp(migrations, folder, { recursive: true });
  const journalFile = join(folder, "meta/_journal.json");
  const journal = JSON.parse(await readFile(journalFile, "utf8"));
  journal.entries = journal.entries.slice(0, count);
  await writeFile(journalFile, JSON.stringify(journal));
  await migrate(drizzle({ client }), { migrationsFolder: folder });
  await rm(folder, { recursive: true });
}

const rows = async (query: string) => (await client.query(query)).rows;
const tables = async () =>
  (
    await rows(
      "select table_name from information_schema.tables where table_schema = 'public' order by 1",
    )
  ).map((row) => row.table_name);

async function fill() {
  await client.query(`
    insert into goals (title) values ('Move more');
    insert into habits (goal_id, name, schedule_type, weekdays, start_date, archived_at, created_at) values
      (1, 'Every day', 'daily', null, '2026-12-01', null, '2026-12-01 08:00'),
      (null, 'Chosen days', 'weekdays', '{5,1,5}', '2026-12-02', null, '2026-12-02 08:00'),
      (null, 'Archived later', 'daily', null, '2026-12-03', '2026-12-10 12:00', '2026-12-03 08:00'),
      (null, 'Archived at once', 'weekdays', '{0}', '2026-12-04', '2026-12-04 12:00', '2026-12-04 08:00');
    insert into check_ins (habit_id, date, status) values
      (1, '2026-12-01', 'done'), (1, '2026-12-24', 'done'),
      (2, '2026-12-04', 'skipped'), (3, '2026-12-05', 'done');
  `);
}

const kept = {
  habits: "select id, goal_id, name, created_at from habits order by id",
  checkIns: "select * from check_ins order by id",
  goals: "select * from goals order by id",
};
const readKept = async () => ({
  habits: await rows(kept.habits),
  checkIns: await rows(kept.checkIns),
  goals: await rows(kept.goals),
});

it("updates an empty database", async () => {
  await applyMigrations(url);
  expect(await tables()).toEqual([
    "check_ins",
    "daily_numbers",
    "daily_targets",
    "goals",
    "habit_schedules",
    "habits",
  ]);
});

it("carries over every habit, check-in and goal", async () => {
  await fill();
  const before = await readKept();
  expect(before.habits).toHaveLength(4);
  expect(before.checkIns).toHaveLength(4);

  await applyMigrations(url);

  expect(await readKept()).toEqual(before);
  const everyDay = [0, 1, 2, 3, 4, 5, 6];
  expect(
    await rows(
      "select habit_id, start_date::text, weekdays, archived from habit_schedules order by habit_id, start_date",
    ),
  ).toEqual([
    row(1, "2026-12-01", everyDay, false),
    row(2, "2026-12-02", [1, 5], false),
    row(3, "2026-12-03", everyDay, false),
    row(3, "2026-12-10", everyDay, true),
    row(4, "2026-12-04", [0], true),
  ]);
  expect(await rows("select request_id from habits")).toEqual(
    Array(4).fill({ request_id: null }),
  );

  // The app shows the same list as before, and can add to it.
  const db = createDatabase(url, createLogger("silent"));
  const app = createApp(createLogger("silent"), db, () => "2026-12-24");
  const list = await request(app).get("/api/today");
  expect(list.body.habits).toEqual([
    {
      id: 1,
      requestId: null,
      name: "Every day",
      weekdays: everyDay,
      status: "done",
      progress: { streak: 1, longest: 1, last30: { done: 2, counted: 24 } },
    },
  ]);
  const added = await request(app)
    .post("/api/habits")
    .send({ requestId: crypto.randomUUID(), name: "New", weekdays: [4] });
  expect(added.body).toEqual({ id: 5, firstDay: "2026-12-24" });
  await db.$client.end();

  // Running it again changes nothing.
  await applyMigrations(url);
  expect(await rows("select from habits")).toHaveLength(5);
});

function row(
  habit_id: number,
  start_date: string,
  weekdays: number[],
  archived: boolean,
) {
  return { habit_id, start_date, weekdays, archived };
}

it("changes nothing when there is a weekly habit, and says which", async () => {
  await fill();
  await client.query(
    "insert into habits (name, schedule_type, weekly_target, start_date) values ('private', 'weekly', 3, '2026-12-05')",
  );
  const before = await readKept();
  const oldColumns = await rows("select * from habits order by id");

  await expect(applyMigrations(url)).rejects.toMatchObject({
    cause: {
      message: expect.stringMatching(/^Nothing was changed: .* Their ids: 5$/),
    },
  });
  expect(await tables()).toEqual(["check_ins", "goals", "habits"]);
  expect(await readKept()).toEqual(before);
  expect(await rows("select * from habits order by id")).toEqual(oldColumns);

  // Once that habit is gone, the same update works.
  await client.query("delete from habits where id = 5");
  await applyMigrations(url);
  expect(await rows("select from habits")).toHaveLength(4);
});

it("adds the daily numbers without touching what is there", async () => {
  await fill();
  await migrateToVersion(2);
  const schedules = "select * from habit_schedules order by 1, 2";
  const before = { ...(await readKept()), schedules: await rows(schedules) };
  expect(before.schedules).toHaveLength(5);
  expect(await tables()).not.toContain("daily_numbers");

  await applyMigrations(url);

  expect({ ...(await readKept()), schedules: await rows(schedules) }).toEqual(
    before,
  );
  expect(await rows("select from daily_numbers")).toHaveLength(0);
  expect(await rows("select from daily_targets")).toHaveLength(0);
});
