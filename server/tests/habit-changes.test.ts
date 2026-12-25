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
import type { Database } from "../src/db/connection.ts";
import { checkIns, habitSchedules, habits } from "../src/db/schema.ts";
import { recordingLogger } from "./recording-logger.ts";
import { clearTables, createTestDatabase } from "./test-database.ts";

// 24 December 2026 is a Thursday.
const thursday = "2026-12-24";
const friday = "2026-12-25";
const saturday = "2026-12-26";
const everyDay = [0, 1, 2, 3, 4, 5, 6];

let db: Database;
let today: string;
let log: ReturnType<typeof recordingLogger>;
beforeAll(async () => {
  db = await createTestDatabase();
});
beforeEach(async () => {
  await clearTables(db);
  today = thursday;
  log = recordingLogger();
});
afterAll(() => db?.$client.end());

const api = () => request(createApp(log.logger, db, () => today));

async function add(name: string, weekdays = everyDay): Promise<number> {
  const requestId = crypto.randomUUID();
  const res = await api()
    .post("/api/habits")
    .send({ requestId, name, weekdays })
    .expect(201);
  return res.body.id;
}
const put = (path: string, body: object, status = 204) =>
  api().put(`/api/habits/${path}`).send(body).expect(status);
const setDays = (id: number, weekdays: number[]) =>
  put(`${id}/weekdays/${today}`, { weekdays });
const setArchived = (id: number, archived: boolean) =>
  put(`${id}/archived/${today}`, { archived });
const tick = (id: number) =>
  put(`${id}/check-ins/${today}`, { status: "done" });

/** The names in each list */
async function lists() {
  const { body } = await api().get("/api/today").expect(200);
  const names = (list: SavedHabit[]) => list.map((habit) => habit.name);
  return [names(body.habits), names(body.notDue), names(body.archived)];
}
const history = () =>
  db
    .select()
    .from(habitSchedules)
    .orderBy(habitSchedules.habitId, habitSchedules.startDate);

describe("renaming", () => {
  it("AC1.4: changes the name and keeps the check-ins and schedule", async () => {
    const id = await add("Strech");
    await tick(id);
    const before = [await db.select().from(checkIns), await history()];
    await put(`${id}/name`, { name: "  Stretch 🧘 " });
    await put(`${id}/name`, { name: "Stretch 🧘" });
    expect(await lists()).toEqual([["Stretch 🧘"], [], []]);
    expect([await db.select().from(checkIns), await history()]).toEqual(before);
  });

  it("works for an archived habit, and leaves other habits alone", async () => {
    const id = await add("Old");
    await add("Other");
    await setArchived(id, true);
    await put(`${id}/name`, { name: "New" });
    expect(await lists()).toEqual([["Other"], [], ["New"]]);
  });
});

describe("changing the days", () => {
  it("AC1.8: starts today, and keeps the old days before that", async () => {
    const id = await add("Draw");
    today = friday;
    await setDays(id, [6, 1]);
    expect(await history()).toEqual([
      { habitId: id, startDate: thursday, weekdays: everyDay, archived: false },
      { habitId: id, startDate: friday, weekdays: [1, 6], archived: false },
    ]);
    expect(await lists()).toEqual([[], ["Draw"], []]);
    today = saturday;
    expect(await lists()).toEqual([["Draw"], [], []]);
  });

  it("AC1.8: keeps one schedule for a day with several changes", async () => {
    const id = await add("Draw", [5]);
    today = friday;
    await setDays(id, [1]);
    await setDays(id, [2]);
    await setDays(id, [5]);
    expect(await history()).toMatchObject([
      { startDate: thursday, weekdays: [5] },
      { startDate: friday, weekdays: [5] },
    ]);
    expect(await lists()).toEqual([["Draw"], [], []]);
  });

  it("starts no new schedule when the days stay the same", async () => {
    const id = await add("Draw", [1, 5]);
    const before = await history();
    today = friday;
    await setDays(id, [5, 1]);
    await setArchived(id, false);
    expect(await history()).toEqual(before);
  });

  it("keeps a habit that is checked in today on today's list", async () => {
    const id = await add("Draw");
    await tick(id);
    await setDays(id, [5]);
    expect(await lists()).toEqual([["Draw"], [], []]);
    await api().delete(`/api/habits/${id}/check-ins/${today}`).expect(204);
    expect(await lists()).toEqual([[], ["Draw"], []]);
  });

  it("leaves an archived habit archived", async () => {
    const id = await add("Draw");
    await setArchived(id, true);
    await setDays(id, [4]);
    expect(await lists()).toEqual([[], [], ["Draw"]]);
    await setArchived(id, false);
    expect(await history()).toMatchObject([{ weekdays: [4], archived: false }]);
  });
});

describe("archiving", () => {
  it("AC1.5, AC1.6: comes off the list with its history, and back with its days", async () => {
    const id = await add("Draw", [4, 6]);
    await tick(id);
    today = friday;
    await setArchived(id, true);
    await setArchived(id, true);
    expect(await lists()).toEqual([[], [], ["Draw"]]);
    today = saturday;
    expect(await lists()).toEqual([[], [], ["Draw"]]);
    await put(`${id}/check-ins/${today}`, { status: "done" }, 404);

    await setArchived(id, false);
    expect(await lists()).toEqual([["Draw"], [], []]);
    expect(await history()).toEqual([
      { habitId: id, startDate: thursday, weekdays: [4, 6], archived: false },
      { habitId: id, startDate: friday, weekdays: [4, 6], archived: true },
      { habitId: id, startDate: saturday, weekdays: [4, 6], archived: false },
    ]);
    expect(await db.$count(checkIns)).toBe(1);
  });

  it("loses nothing when it is archived and restored on the day it was added", async () => {
    const id = await add("Draw", [4]);
    await tick(id);
    const before = [await db.select().from(checkIns), await history()];
    await setArchived(id, true);
    expect(await lists()).toEqual([[], [], ["Draw"]]);
    await setArchived(id, false);
    expect([await db.select().from(checkIns), await history()]).toEqual(before);
    const { body } = await api().get("/api/today");
    expect(body.habits).toMatchObject([{ id, weekdays: [4], status: "done" }]);
  });

  it("keeps both when the days change and it is archived at the same time", async () => {
    const id = await add("Draw");
    today = friday;
    await Promise.all([setDays(id, [1]), setArchived(id, true)]);
    expect((await history()).at(-1)).toMatchObject({
      startDate: friday,
      weekdays: [1],
      archived: true,
    });
  });
});

describe("refusing a change", () => {
  const good = {
    name: { name: "New" },
    weekdays: { weekdays: [1] },
    archived: { archived: true },
  };
  const day = { name: "", weekdays: `/${thursday}`, archived: `/${thursday}` };
  const kinds = ["name", "weekdays", "archived"] as const;
  const everything = async () => [
    await db.select().from(habits),
    await history(),
  ];

  it.each(kinds)("answers 404 for an unknown habit: %s", async (kind) => {
    await put(`99/${kind}${day[kind]}`, good[kind], 404);
    expect(await db.$count(habitSchedules)).toBe(0);
  });

  it.each(["weekdays", "archived"] as const)(
    "AC1.11: answers 409 for %s on a day that isn't today",
    async (kind) => {
      const id = await add("Draw");
      const before = await everything();
      today = friday;
      await put(`${id}/${kind}/${thursday}`, good[kind], 409);
      await put(`${id}/${kind}/${saturday}`, good[kind], 409);
      expect(await everything()).toEqual(before);
    },
  );

  it.each([
    ["name", {}, /name first/],
    ["name", { name: "  " }, /name first/],
    ["name", { name: "private".repeat(20) }, /name to 100/],
    ["name", { name: "private\n" + "x" }, /in the name/],
    ["name", ["private"], /JSON/],
    ["weekdays", {}, /at least one day/],
    ["weekdays", { weekdays: [] }, /at least one day/],
    ["weekdays", { weekdays: [1, 1] }, /day only once/],
    ["weekdays", { weekdays: [7] }, /days must be/],
    ["weekdays", { weekdays: ["private"] }, /days must be/],
    ["archived", {}, /true or false/],
    ["archived", { archived: "private" }, /true or false/],
  ] as const)(
    "AC1.3: answers 400 for a bad %s: %j",
    async (kind, body, error) => {
      const id = await add("Draw");
      const before = await everything();
      const res = await put(`${id}/${kind}${day[kind]}`, body, 400);
      expect(res.body.error).toMatch(error);
      expect(res.text).not.toContain("private");
      expect(await everything()).toEqual(before);
    },
  );

  it.each([
    "0/name",
    "private/name",
    "1/weekdays/2026-02-30",
    "1/archived/private",
  ])("answers 400 for the address %s", async (path) => {
    const body = { ...good.name, ...good.weekdays, ...good.archived };
    const res = await put(path, body, 400);
    expect(res.text).not.toContain("private");
  });
});

it("AC15.3: logs the changes without a name, a date or an id", async () => {
  const id = await add("private-one");
  await put(`${id}/name`, { name: "private-two" });
  await setDays(id, [1]);
  await setArchived(id, true);
  await vi.waitFor(() => expect(log.logs()).toHaveLength(4));
  expect(log.logs().map(({ route }) => route)).toEqual([
    "/api/habits",
    "/api/habits/:id/name",
    "/api/habits/:id/weekdays/:date",
    "/api/habits/:id/archived/:date",
  ]);
  expect(log.rawLogs()).not.toMatch(/private|2026-12-24"/);
});
