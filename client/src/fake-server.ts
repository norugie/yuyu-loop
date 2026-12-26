import type {
  DayAnswer,
  HabitDetails,
  ListedHabit,
  NewHabit,
  SavedHabit,
} from "../../shared/habits";
import type { MonthAnswer } from "../../shared/month";
import { daysOfMonth, firstDayOf, weekdayOf } from "../../shared/weekdays";
import { fakeNumbers } from "./fake-numbers";

type HabitChange = Partial<HabitDetails & { archived: boolean }>;

const noProgress = { streak: 0, longest: 0, last30: null };
const everyDay = [0, 1, 2, 3, 4, 5, 6];

export const listed = (
  id: number,
  name: string,
  status: ListedHabit["status"] = "open",
): ListedHabit => ({
  id,
  requestId: null,
  name,
  weekdays: everyDay,
  status,
  progress: noProgress,
});

/** A habit with a current streak */
export const withStreak = (habit: ListedHabit, streak: number) => ({
  ...habit,
  progress: { ...noProgress, streak },
});

/**
 * A small stand-in for the server, for the tests of the page. It keeps what was
 * saved, and `hold` keeps back its answers until the test lets them go.
 */
export function fakeServer() {
  const numbers = fakeNumbers();
  const state = {
    date: "2026-12-24",
    habits: [listed(1, "Stretch"), listed(2, "Read")],
    notDue: [] as SavedHabit[],
    archived: [] as SavedHabit[],
    firstDay: "2026-12-24" as string | null,
    /** The habits of days before `date` */
    past: {} as Record<string, ListedHabit[]>,
    /** What a month shows, instead of what follows from the habits above */
    totals: {} as Record<string, { done: number; counted: number }>,
    monthDown: false,
    /** Kept apart, because they come beside the others */
    monthRequests: [] as string[],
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
    if (!state.ids.has(requestId))
      place({ ...habit, id, progress: noProgress }, false);
    state.ids.set(requestId, id);
    return json(201, { id, firstDay: firstDayOf(habit.weekdays, state.date) });
  }

  /** The real rules are the server's. Here, only done today adds a day. */
  function progressAfter(habit: ListedHabit, to: ListedHabit["status"]) {
    const { progress } = habit;
    const change = Number(to === "done") - Number(habit.status === "done");
    return progress && { ...progress, streak: progress.streak + change };
  }

  function checkIn(id: number, date: string, status: ListedHabit["status"]) {
    if (date > state.date) return json(409, {});
    const list = date === state.date ? state.habits : state.past[date];
    if (!list?.some((habit) => habit.id === id)) return json(404, {});
    const changed = list.map((habit) =>
      habit.id === id
        ? { ...habit, status, progress: progressAfter(habit, status) }
        : habit,
    );
    if (date === state.date) state.habits = changed;
    else state.past[date] = changed;
    return new Response(null, { status: 204 });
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
    if (what === "check-ins" && date) {
      const status = method === "PUT" ? JSON.parse(body).status : "open";
      return checkIn(Number(id), date, status);
    }
    if (date !== undefined && date !== state.date) return json(409, {});
    const { habits, notDue, archived } = state;
    const habit = [...habits, ...notDue, ...archived].find(
      (h) => h.id === Number(id),
    );
    if (!habit) return json(404, {});
    edit(habit, JSON.parse(body));
    return new Response(null, { status: 204 });
  }

  function showDay(date: string): Response {
    const { date: today, firstDay, habits, notDue, archived } = state;
    const now = { date: today, today, firstDay, habits, notDue, archived };
    if (date === today || date === "today") {
      return json(200, now satisfies DayAnswer);
    }
    if (date > today) return json(409, {});
    const habitsThen = (state.past[date] ?? []).map((habit) => ({
      ...habit,
      progress: null,
    }));
    const past = { habits: habitsThen, notDue: [], archived: [] };
    return json(200, { ...now, ...past, date } satisfies DayAnswer);
  }

  function showMonth(month: string): Response {
    state.monthRequests.push(month);
    if (state.monthDown) return new Response("", { status: 500 });
    const { date: today, totals, habits, past } = state;
    const days = daysOfMonth(month)
      .filter((date) => date <= today)
      .map((date) => {
        const list = date === today ? habits : (past[date] ?? []);
        const counted = list.filter(({ status }) => status !== "skipped");
        const done = counted.filter(({ status }) => status === "done").length;
        const targets = numbers.total(date);
        const total = totals[date] ?? {
          done: done + targets.done,
          counted: counted.length + targets.counted,
        };
        return { date, ...total };
      });
    return json(200, { month, days } satisfies MonthAnswer);
  }

  function answer(method: string, path: string, body: string): Response {
    // What Vite answers while our server is down
    if (state.down) return new Response("", { status: 500 });
    if (path === "/api/health") return json(200, { status: "ok" });
    if (path === "/api/habits") return addHabit(JSON.parse(body));
    const [, date] = path.match(/^\/api\/(?:days\/)?(today|[\d-]+)$/) ?? [];
    return date ? showDay(date) : change(method, path, body);
  }

  const fetch = async (path: string, init: RequestInit = {}) => {
    const [, month] = path.match(/^\/api\/months\/(.+)$/) ?? [];
    if (month) return state.down ? answer("GET", path, "") : showMonth(month);
    if (path.startsWith("/api/numbers/") && !state.down) {
      return numbers.answer(path, init);
    }
    const method = init.method ?? "GET";
    state.requests.push(`${method} ${path}`);
    if (state.hold) {
      await new Promise<void>((resolve) => state.waiting.push(resolve));
    }
    return answer(method, path, String(init.body));
  };
  return Object.assign(state, {
    fetch,
    numbers,
    /** Midnight passes: what was today is a past day now. */
    startDay(date: string) {
      state.past[state.date] = state.habits;
      state.date = date;
      state.habits = state.habits.map((h) => ({ ...h, status: "open" }));
    },
    letGo() {
      state.hold = false;
      for (const resolve of state.waiting.splice(0)) resolve();
    },
  });
}
