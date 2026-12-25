// @vitest-environment happy-dom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NewHabit, SavedHabit } from "../../shared/habits";
import { App } from "./App";

// A small stand-in for the server. It keeps what was saved, and `hold` keeps
// back its answers until the test lets them go.
let server: ReturnType<typeof fakeServer>;

function nextDay(from: string, weekdays: number[]): string {
  const day = new Date(from);
  while (!weekdays.includes(day.getUTCDay())) {
    day.setUTCDate(day.getUTCDate() + 1);
  }
  return day.toISOString().slice(0, 10);
}

function fakeServer() {
  const state = {
    date: "2026-12-24",
    habits: [
      { id: 1, requestId: null, name: "Stretch", status: "open" },
      { id: 2, requestId: null, name: "Read", status: "open" },
    ] as SavedHabit[],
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

  function addHabit(habit: NewHabit): Response {
    const { requestId, name, weekdays } = habit;
    state.sent.push(habit);
    const firstDay = nextDay(state.date, weekdays);
    const id = state.ids.get(requestId) ?? 100 + state.ids.size;
    if (!state.ids.has(requestId) && firstDay === state.date) {
      const status = "open";
      state.habits = [...state.habits, { id, requestId, name, status }];
    }
    state.ids.set(requestId, id);
    return json(201, { id, firstDay });
  }

  function answer(method: string, path: string, body: string): Response {
    // What Vite answers while our server is down
    if (state.down) return new Response("", { status: 500 });
    if (path === "/api/health") return json(200, { status: "ok" });
    if (path === "/api/today") {
      return json(200, { date: state.date, habits: state.habits });
    }
    if (path === "/api/habits") {
      return addHabit(JSON.parse(body));
    }
    const [, id, date] = path.match(/habits\/(\d+)\/check-ins\/(.+)$/) ?? [];
    if (date !== state.date) return json(409, {});
    if (!state.habits.some((h) => h.id === Number(id))) return json(404, {});
    state.habits = state.habits.map((h) =>
      h.id === Number(id)
        ? { ...h, status: method === "PUT" ? "done" : "open" }
        : h,
    );
    return new Response(null, { status: 204 });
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

beforeEach(() => {
  server = fakeServer();
  vi.stubGlobal("fetch", server.fetch);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const box = (name: string) => screen.getByLabelText(`${name}: done`);
const isDone = (name: string) =>
  box(name).getAttribute("aria-pressed") === "true";
const row = (name: string) => {
  const item = box(name).closest("li");
  if (!item) throw new Error(`no row for ${name}`);
  return within(item);
};
const status = (name: string) => row(name).getByRole("status").textContent;
const nameInput = () => screen.getByLabelText<HTMLInputElement>("Habit name");
const days = () => screen.getAllByRole<HTMLInputElement>("checkbox");
const pick = (...names: string[]) => {
  for (const day of days()) {
    if (day.checked !== names.includes(day.getAttribute("aria-label") ?? "")) {
      fireEvent.click(day);
    }
  }
};
const alert = () => screen.getByRole("alert").textContent;
const changes = () => server.requests.filter((r) => !r.startsWith("GET"));
const count = () =>
  screen.getByRole("progressbar").getAttribute("aria-valuetext");

async function open() {
  render(<App />);
  await screen.findByText("Thursday 24 December");
}

function submitName(name: string) {
  fireEvent.change(nameInput(), { target: { value: name } });
  fireEvent.click(screen.getByRole("button", { name: "Add habit" }));
}

const comeBack = () => fireEvent(document, new Event("visibilitychange"));

describe("checking in", () => {
  it("AC2.2: looks done only once it is saved, and still is after a reload", async () => {
    await open();
    server.hold = true;
    fireEvent.click(box("Stretch"));
    expect(status("Stretch")).toBe("Saving…");
    expect(isDone("Stretch")).toBe(false);
    expect(count()).toBe("0 of 2");

    server.letGo();
    await waitFor(() => expect(isDone("Stretch")).toBe(true));
    expect(status("Stretch")).toBe("");
    expect(count()).toBe("1 of 2");
    expect(changes()).toEqual(["PUT /api/habits/1/check-ins/2026-12-24"]);

    cleanup();
    await open();
    expect(isDone("Stretch")).toBe(true);
    expect(isDone("Read")).toBe(false);
  });

  it("AC2.4: undoes a check-in", async () => {
    server.habits = [
      { id: 1, requestId: null, name: "Stretch", status: "done" },
    ];
    await open();
    fireEvent.click(box("Stretch"));
    await waitFor(() => expect(isDone("Stretch")).toBe(false));
    expect(changes()).toEqual(["DELETE /api/habits/1/check-ins/2026-12-24"]);
  });

  it("AC5.3: says so when saving fails, and tries the same change again", async () => {
    server.habits = [
      { id: 1, requestId: null, name: "Stretch", status: "done" },
    ];
    await open();
    server.down = true;
    fireEvent.click(box("Stretch"));
    const again = await screen.findByLabelText("Try again: Stretch");
    expect(status("Stretch")).toBe("Couldn't save");
    expect(isDone("Stretch")).toBe(true);

    server.down = false;
    again.focus();
    fireEvent.click(again);
    expect(document.activeElement).toBe(box("Stretch"));
    await waitFor(() => expect(isDone("Stretch")).toBe(false));
    expect(status("Stretch")).toBe("");
    expect(changes()).toEqual([
      "DELETE /api/habits/1/check-ins/2026-12-24",
      "DELETE /api/habits/1/check-ins/2026-12-24",
    ]);
  });

  it("shows a tick that was saved when only the answer got lost", async () => {
    await open();
    vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
      const answer = await server.fetch(path, init);
      if (init?.method === "PUT") throw new TypeError("connection lost");
      return answer;
    });
    fireEvent.click(box("Stretch"));
    await waitFor(() => expect(isDone("Stretch")).toBe(true));
    expect(status("Stretch")).toBe("");
  });

  it("doesn't take another server's page for a saved change", async () => {
    await open();
    vi.stubGlobal("fetch", async () => new Response("<html>"));
    fireEvent.click(box("Stretch"));
    await screen.findByLabelText("Try again: Stretch");
    expect(isDone("Stretch")).toBe(false);
  });

  it("ignores more clicks while saving, and saves other habits in order", async () => {
    await open();
    server.hold = true;
    fireEvent.click(box("Stretch"));
    fireEvent.click(box("Stretch"));
    fireEvent.click(box("Read"));
    fireEvent.click(box("Stretch"));
    // The second request waits for the first.
    await waitFor(() => expect(changes()).toHaveLength(1));

    server.letGo();
    await waitFor(() => expect(isDone("Read")).toBe(true));
    expect(isDone("Stretch")).toBe(true);
    expect(changes()).toEqual([
      "PUT /api/habits/1/check-ins/2026-12-24",
      "PUT /api/habits/2/check-ins/2026-12-24",
    ]);
  });

  it("keeps a tick when an older answer arrives late", async () => {
    await open();
    server.hold = true;
    comeBack();
    await waitFor(() => expect(server.waiting).toHaveLength(1));
    fireEvent.click(box("Stretch"));

    server.letGo();
    await waitFor(() => expect(isDone("Stretch")).toBe(true));
    expect(status("Stretch")).toBe("");
  });

  it("keeps a failed change while the list is loaded again", async () => {
    await open();
    server.down = true;
    fireEvent.click(box("Stretch"));
    await screen.findByLabelText("Try again: Stretch");
    server.down = false;
    server.habits.push({
      id: 3,
      requestId: null,
      name: "Draw",
      status: "open",
    });
    comeBack();
    await screen.findByLabelText("Draw: done");
    expect(status("Stretch")).toBe("Couldn't save");
  });
});

describe("a new day", () => {
  it("loads the new day instead of saving a late tick on it", async () => {
    await open();
    server.date = "2026-12-25";
    fireEvent.click(box("Stretch"));
    await screen.findByText("Friday 25 December");
    expect(isDone("Stretch")).toBe(false);
    expect(status("Stretch")).toBe("");
    expect(server.habits[0]?.status).toBe("open");
  });

  it("says a late tick failed when the new day can't be loaded", async () => {
    await open();
    vi.stubGlobal("fetch", async (path: string) =>
      path === "/api/today"
        ? new Response("", { status: 500 })
        : new Response("", { status: 409 }),
    );
    fireEvent.click(box("Stretch"));
    await screen.findByLabelText("Try again: Stretch");
  });

  it("loads the new day by itself when the page stays open", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    try {
      await open();
      server.date = "2026-12-25";
      vi.advanceTimersByTime(5 * 60 * 1000);
      await screen.findByText("Friday 25 December");
    } finally {
      vi.useRealTimers();
    }
  });

  it("warns that the list is old when only a new habit could be saved", async () => {
    await open();
    vi.stubGlobal("fetch", async (path: string, init?: RequestInit) =>
      path === "/api/today"
        ? new Response("", { status: 500 })
        : server.fetch(path, init),
    );
    submitName("Draw");
    await screen.findByLabelText("Draw: done");
    await screen.findByText("Something went wrong on the server.");
  });

  it("loads the new day when the tab is opened again", async () => {
    await open();
    server.date = "2026-12-25";
    comeBack();
    await screen.findByText("Friday 25 December");
  });

  it("doesn't mark the new day when a tick for the old one fails", async () => {
    await open();
    server.hold = true;
    server.date = "2026-12-25";
    comeBack();
    await waitFor(() => expect(server.waiting).toHaveLength(1));
    fireEvent.click(box("Stretch"));
    // The new day still loads, but nothing after it does.
    const stop = vi.fn(async () => new Response("", { status: 500 }));
    vi.stubGlobal("fetch", stop);
    server.letGo();
    await screen.findByText("Friday 25 December");
    // The tick, and loading the list after it
    await waitFor(() => expect(stop).toHaveBeenCalledTimes(2));
    await new Promise((resolve) => setTimeout(resolve));
    expect(status("Stretch")).toBe("");
  });

  it("removes a habit that is gone", async () => {
    await open();
    server.habits = server.habits.slice(1);
    fireEvent.click(box("Stretch"));
    await waitFor(() =>
      expect(screen.queryByLabelText("Stretch: done")).toBeNull(),
    );
  });
});

describe("coming back to the tab", () => {
  it("AC5.3: says that the list couldn't be loaded again, and keeps it", async () => {
    await open();
    server.down = true;
    comeBack();
    await screen.findByText("Can't reach the server.");
    screen.getByText("Thursday 24 December");
    box("Stretch");

    server.down = false;
    server.habits.push({
      id: 3,
      requestId: null,
      name: "Draw",
      status: "open",
    });
    fireEvent.click(box("Stretch"));
    await waitFor(() => expect(isDone("Stretch")).toBe(true));
    await screen.findByLabelText("Draw: done");
    expect(screen.queryByText("Can't reach the server.")).toBeNull();
  });

  it("keeps the keyboard's place when a retry button goes away by itself", async () => {
    server.down = true;
    render(<App />);
    (await screen.findByRole("button", { name: "Try again" })).focus();
    server.down = false;
    comeBack();
    await screen.findByLabelText("Stretch: done");
    expect(document.activeElement).toBe(screen.getByRole("heading"));

    server.down = true;
    fireEvent.click(box("Stretch"));
    (await screen.findByLabelText("Try again: Stretch")).focus();
    server.down = false;
    server.habits = [
      { id: 1, requestId: null, name: "Stretch", status: "done" },
    ];
    comeBack();
    await waitFor(() => expect(isDone("Stretch")).toBe(true));
    expect(document.activeElement).toBe(box("Stretch"));
  });
});

describe("adding a habit", () => {
  it("AC1.1: adds it to the list and empties the field, with the focus in it", async () => {
    await open();
    submitName("  Draw ");
    await screen.findByLabelText("Draw: done");
    expect(nameInput().value).toBe("");
    expect(document.activeElement).toBe(nameInput());
    expect(count()).toBe("0 of 3");
  });

  it.each([
    ["", "Give the habit a name first."],
    ["a".repeat(101), "Keep the name to 100 characters or fewer."],
  ])(
    "AC1.3: explains what is wrong with a name, and sends nothing",
    async (name, message) => {
      await open();
      submitName(name);
      expect(alert()).toBe(message);
      expect(nameInput().getAttribute("aria-invalid")).toBe("true");
      expect(document.activeElement).toBe(nameInput());
      expect(changes()).toEqual([]);

      fireEvent.change(nameInput(), { target: { value: "Draw" } });
      expect(alert()).toBe("");
    },
  );

  it("AC1.2: starts with every day on, Sunday first, under full names", async () => {
    await open();
    const group = within(screen.getByRole("group", { name: "Days" }));
    expect(
      group.getAllByRole("checkbox").map((d) => d.getAttribute("aria-label")),
    ).toEqual([
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ]);
    submitName("Draw");
    await screen.findByLabelText("Draw: done");
    expect(server.sent[0]?.weekdays).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(screen.queryByText(/^First up/)).toBeNull();
  });

  it("AC1.1: says when a habit for other days comes first, and resets the days", async () => {
    await open();
    pick("Monday", "Wednesday");
    submitName("Draw");
    const line = await screen.findByText("First up on Monday.");
    expect(line.getAttribute("role")).toBe("status");
    expect(server.sent[0]?.weekdays).toEqual([1, 3]);
    expect(screen.queryByLabelText("Draw: done")).toBeNull();
    expect(days().every((day) => day.checked)).toBe(true);
    expect(document.activeElement).toBe(nameInput());

    fireEvent.change(nameInput(), { target: { value: "R" } });
    expect(line.textContent).toBe("");
  });

  it("AC1.3: asks for a day when none is chosen, and sends nothing", async () => {
    await open();
    pick();
    submitName("Draw");
    expect(alert()).toBe("Pick at least one day.");
    expect(document.activeElement).toBe(days()[0]);
    expect(days()[0]?.getAttribute("aria-invalid")).toBe("true");
    expect(nameInput().getAttribute("aria-invalid")).toBe("false");
    expect(nameInput().value).toBe("Draw");
    expect(changes()).toEqual([]);

    pick("Thursday");
    expect(alert()).toBe("");
  });

  it("keeps what was filled in when saving fails", async () => {
    await open();
    server.down = true;
    pick("Thursday");
    submitName("Draw");
    await waitFor(() => expect(alert()).toBe("Couldn't save. Try again."));
    expect(nameInput().value).toBe("Draw");
    expect(days().filter((day) => day.checked)).toHaveLength(1);
    expect(screen.queryByLabelText("Draw: done")).toBeNull();
  });

  it("AC1.9: adds a habit once when it is tried again, but a changed one is new", async () => {
    await open();
    vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
      const answer = await server.fetch(path, init);
      if (init?.method === "POST") throw new TypeError("connection lost");
      return answer;
    });
    const fail = async (name: string) => {
      submitName(name);
      await waitFor(() => expect(alert()).toBe("Couldn't save. Try again."));
    };
    const ids = () => new Set(server.sent.map((h) => h.requestId)).size;
    // On a Friday, so the list can't show that it was saved
    pick("Friday");
    await fail("Draw");
    fireEvent.change(nameInput(), { target: { value: "Dra" } });
    await fail("Draw");
    expect(ids()).toBe(1);
    await fail("Drawing");
    pick("Saturday");
    await fail("Drawing");
    expect(ids()).toBe(3);

    // Going back to an earlier one is trying that one again.
    vi.stubGlobal("fetch", server.fetch);
    pick("Friday");
    submitName("Draw");
    await screen.findByText("First up on Friday.");
    expect(ids()).toBe(3);

    // Once it is confirmed, the same habit on purpose is a new one.
    pick("Friday");
    submitName("Draw");
    await waitFor(() => expect(ids()).toBe(4));
    await screen.findByText("First up on Friday.");
  });

  it("keeps the days as they were sent while saving", async () => {
    await open();
    server.hold = true;
    submitName("Draw");
    pick("Thursday");
    expect(days().every((day) => day.checked)).toBe(true);
    screen.getByRole("button", { name: "Saving…" });
    server.letGo();
    await screen.findByLabelText("Draw: done");
  });

  it("notices that a habit was saved when only the answer got lost", async () => {
    await open();
    let lost = false;
    vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
      const answer = await server.fetch(path, init);
      if (init?.method !== "POST" || lost) return answer;
      lost = true;
      throw new TypeError("connection lost");
    });
    submitName("Draw");
    await screen.findByLabelText("Draw: done");
    await waitFor(() => expect(nameInput().value).toBe(""));
    expect(lost).toBe(true);
    expect(alert()).toBe("");
  });

  it("AC1.9: trusts the list when every answer to a new habit got lost", async () => {
    server.habits = [{ id: 1, requestId: null, name: "Draw", status: "open" }];
    await open();
    vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
      const answer = await server.fetch(path, init);
      if (init?.method === "POST") throw new TypeError("connection lost");
      return answer;
    });
    submitName("Draw");
    await waitFor(() => expect(nameInput().value).toBe(""));
    expect(alert()).toBe("");
    expect(screen.getAllByLabelText("Draw: done")).toHaveLength(2);
  });

  it("shows the new day when a habit is added just after midnight", async () => {
    await open();
    server.date = "2026-12-25";
    submitName("Draw");
    await screen.findByText("Friday 25 December");
    screen.getByLabelText("Draw: done");
  });

  it("sends a habit once when the button is pressed twice", async () => {
    await open();
    server.hold = true;
    submitName("Draw");
    fireEvent.click(screen.getByRole("button", { name: "Saving…" }));
    server.letGo();
    await screen.findByLabelText("Draw: done");
    expect(changes()).toEqual(["POST /api/habits"]);
  });
});

describe("loading", () => {
  it("shows only the form and a line from Yuyu when there are no habits", async () => {
    server.habits = [];
    await open();
    screen.getByText(/^Nothing on the menu today\./);
    expect(nameInput()).toBeTruthy();
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.queryByRole("progressbar")).toBeNull();
  });

  it("AC5.3: says once why it can't load, and offers a retry", async () => {
    server.down = true;
    render(<App />);
    screen.getByText("Loading…");
    await screen.findByText("Can't reach the server.");
    expect(screen.getAllByRole("status")).toHaveLength(1);
    expect(screen.queryByLabelText("Habit name")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByText("Checking…");
    await screen.findByText("Can't reach the server.");

    server.down = false;
    screen.getByRole("button", { name: "Try again" }).focus();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByLabelText("Stretch: done");
    expect(screen.queryByText("Can't reach the server.")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("heading"));
  });

  it("says when the server is up but its database isn't", async () => {
    vi.stubGlobal("fetch", async (path: string) =>
      path === "/api/health"
        ? Response.json({ status: "database not responding" }, { status: 503 })
        : new Response("", { status: 500 }),
    );
    render(<App />);
    await screen.findByText("The database isn't responding.");
  });

  it("refuses an answer that isn't what was agreed", async () => {
    server.habits = [
      { id: 1, requestId: null, name: "Stretch", status: "maybe" as "open" },
    ];
    render(<App />);
    await screen.findByText("Something went wrong on the server.");
  });
});
