import type {
  HabitDetails,
  ListedHabit,
  NewHabit,
  SavedHabit,
  TodayAnswer,
} from "../../shared/habits";

type HabitChange = Partial<HabitDetails & { archived: boolean }>;

const everyDay = [0, 1, 2, 3, 4, 5, 6];

export const listed = (
  id: number,
  name: string,
  status: ListedHabit["status"] = "open",
): ListedHabit => ({ id, requestId: null, name, weekdays: everyDay, status });

const weekdayOf = (date: string) => new Date(date).getUTCDay();

function nextDay(from: string, weekdays: number[]): string {
  const day = new Date(from);
  while (!weekdays.includes(day.getUTCDay())) {
    day.setUTCDate(day.getUTCDate() + 1);
  }
  return day.toISOString().slice(0, 10);
}

/**
 * A small stand-in for the server, for the tests of the page. It keeps what was
 * saved, and `hold` keeps back its answers until the test lets them go.
 */
export function fakeServer() {
  const state = {
    date: "2026-12-24",
    habits: [listed(1, "Stretch"), listed(2, "Read")],
    notDue: [] as SavedHabit[],
    archived: [] as SavedHabit[],
    down: false,
    requests: [] as string[],
    /** Every new habit that arrived, also when it was already saved */
    sent: [] as NewHabit[],
    ids: new Map<string, number>(),
    waiting: [] as (() => void)[],
    hold: false,
  };
  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status });

  /** Puts a habit in the list it belongs in now. */
  function place(habit: SavedHabit, archived: boolean) {
    const others = <T extends SavedHabit>(list: T[]) =>
      list.filter(({ id }) => id !== habit.id);
    const status = state.habits.find(({ id }) => id === habit.id)?.status;
    const due = habit.weekdays.includes(weekdayOf(state.date));
    state.habits = others(state.habits);
    state.notDue = others(state.notDue);
    state.archived = others(state.archived);
    if (archived) state.archived.push(habit);
    else if (due) state.habits.push({ ...habit, status: status ?? "open" });
    else state.notDue.push(habit);
  }

  function addHabit(habit: NewHabit): Response {
    const { requestId } = habit;
    state.sent.push(habit);
    const id = state.ids.get(requestId) ?? 100 + state.ids.size;
    if (!state.ids.has(requestId)) place({ ...habit, id }, false);
    state.ids.set(requestId, id);
    return json(201, { id, firstDay: nextDay(state.date, habit.weekdays) });
  }

  function tick(id: number, done: boolean) {
    const status = done ? "done" : "open";
    state.habits = state.habits.map((habit) =>
      habit.id === id ? { ...habit, status } : habit,
    );
  }

  function edit(habit: SavedHabit, values: HabitChange) {
    const { archived = state.archived.includes(habit), ...details } = values;
    Object.assign(habit, details);
    // Only a new name leaves a habit where it is in the list.
    if (Object.keys(values).join() !== "name") place(habit, archived);
  }

  function change(method: string, path: string, body: string): Response {
    const [, id, what, date] =
      path.match(/^\/api\/habits\/(\d+)\/([a-z-]+)(?:\/(.+))?$/) ?? [];
    if (date !== undefined && date !== state.date) return json(409, {});
    const { habits, notDue, archived } = state;
    const habit = [...habits, ...notDue, ...archived].find(
      (h) => h.id === Number(id),
    );
    if (!habit) return json(404, {});
    if (what === "check-ins") tick(habit.id, method === "PUT");
    else edit(habit, JSON.parse(body));
    return new Response(null, { status: 204 });
  }

  function answer(method: string, path: string, body: string): Response {
    // What Vite answers while our server is down
    if (state.down) return new Response("", { status: 500 });
    if (path === "/api/health") return json(200, { status: "ok" });
    if (path === "/api/habits") return addHabit(JSON.parse(body));
    if (path !== "/api/today") return change(method, path, body);
    const { date, habits, notDue, archived } = state;
    return json(200, { date, habits, notDue, archived } satisfies TodayAnswer);
  }

  const fetch = async (path: string, init: RequestInit = {}) => {
    const method = init.method ?? "GET";
    state.requests.push(`${method} ${path}`);
    if (state.hold) {
      await new Promise<void>((resolve) => state.waiting.push(resolve));
    }
    return answer(method, path, String(init.body));
  };
  return Object.assign(state, {
    fetch,
    letGo() {
      state.hold = false;
      for (const resolve of state.waiting.splice(0)) resolve();
    },
  });
}
