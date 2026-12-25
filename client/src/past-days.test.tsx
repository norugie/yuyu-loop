// @vitest-environment happy-dom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";
import { fakeServer, listed, withStreak } from "./fake-server";

// Thursday 24 December is today. The first habit started on Monday.
let server: ReturnType<typeof fakeServer>;
beforeEach(() => {
  server = fakeServer();
  server.firstDay = "2026-12-21";
  server.past = {
    "2026-12-23": [listed(1, "Stretch"), listed(3, "Swim", "done")],
    "2026-12-22": [listed(4, "Tuesday habit")],
    "2026-12-21": [listed(5, "Monday habit")],
  };
  vi.stubGlobal("fetch", server.fetch);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const button = (name: string) => screen.getByRole("button", { name });
const none = (name: string | RegExp) =>
  expect(screen.queryByRole("button", { name })).toBeNull();
/** Today's list stays on the page while a past day is shown, but hidden. */
const visible = (text: string | RegExp) =>
  screen
    .queryAllByText(text)
    .filter((found) => !found.closest("[style*='display: none']"));
const heading = (name: string) => screen.findByRole("heading", { name });
const back = () => button("Previous day");
const next = () => button("Next day");
const off = (element: HTMLElement) =>
  element.getAttribute("aria-disabled") === "true";
const changes = () => server.requests.filter((r) => !r.startsWith("GET"));
const count = () =>
  screen.getByRole("progressbar").getAttribute("aria-valuetext");
const tick = () => new Promise((resolve) => setTimeout(resolve, 5));

async function open() {
  render(<App />);
  await screen.findByText("Thursday 24 December");
}
async function openYesterday() {
  await open();
  fireEvent.click(back());
  await heading("Yesterday's menu");
}

describe("skipping", () => {
  it("AC2.3, AC2.4: skips and undoes, without counting against the day", async () => {
    await open();
    button("Skip: Stretch").focus();
    fireEvent.click(button("Skip: Stretch"));
    const undo = await screen.findByRole("button", { name: "Undo: Stretch" });
    expect(count()).toBe("0 of 1");
    expect(document.activeElement).toBe(undo);
    expect(button("Stretch: done").getAttribute("aria-pressed")).toBe("false");
    screen.getByText("Skipped.");

    fireEvent.click(undo);
    await screen.findByRole("button", { name: "Skip: Stretch" });
    expect(count()).toBe("0 of 2");
    expect(changes()).toEqual([
      "PUT /api/habits/1/check-ins/2026-12-24",
      "DELETE /api/habits/1/check-ins/2026-12-24",
    ]);
  });

  it("switches from skipped to done with the box", async () => {
    server.habits = [listed(1, "Stretch", "skipped")];
    await open();
    fireEvent.click(button("Stretch: done"));
    await waitFor(() => none(/^(Undo|Skip): Stretch$/));
    expect(server.habits[0]?.status).toBe("done");
    expect(changes()).toHaveLength(1);
  });

  it("AC5.3: repeats the skip after it failed, and keeps the focus", async () => {
    await open();
    server.down = true;
    button("Skip: Stretch").focus();
    fireEvent.click(button("Skip: Stretch"));
    const again = await screen.findByRole("button", {
      name: "Try again: Stretch",
    });
    none("Skip: Stretch");
    screen.getByText("Couldn't save");
    expect(document.activeElement).toBe(again);
    server.down = false;
    fireEvent.click(again);
    await screen.findByRole("button", { name: "Undo: Stretch" });
    expect(server.habits[0]?.status).toBe("skipped");
  });

  it("ignores a second click while saving", async () => {
    await open();
    server.hold = true;
    fireEvent.click(button("Skip: Stretch"));
    fireEvent.click(button("Skip: Stretch"));
    fireEvent.click(button("Stretch: done"));
    server.letGo();
    await screen.findByRole("button", { name: "Undo: Stretch" });
    expect(changes()).toHaveLength(1);
  });
});

describe("streaks", () => {
  const row = (name: string) => button(`${name}: done`).closest("li");

  it("AC3.8: follows ticks, undoing and skips, as the server counts them", async () => {
    server.habits = [withStreak(listed(1, "Stretch"), 5), listed(2, "Read")];
    await open();
    expect(row("Stretch")?.textContent).toContain("5 days in a row");
    expect(row("Read")?.textContent).not.toMatch(/day/);
    fireEvent.click(button("Stretch: done"));
    fireEvent.click(button("Read: done"));
    await screen.findByText("6 days");
    await screen.findByText("1 day");
    fireEvent.click(button("Stretch: done"));
    await screen.findByText("5 days");
    fireEvent.click(button("Read: done"));
    await waitFor(() => expect(screen.queryByText("1 day")).toBeNull());
    fireEvent.click(button("Skip: Stretch"));
    await screen.findByRole("button", { name: "Undo: Stretch" });
    screen.getByText("5 days");
  });

  it("shows no streak, instead of an old one, when it can't be loaded again", async () => {
    server.habits = [withStreak(listed(1, "Stretch", "done"), 7)];
    await open();
    screen.getByText("7 days");
    vi.stubGlobal("fetch", (path: string, init?: RequestInit) =>
      init?.method
        ? server.fetch(path, init)
        : Promise.resolve(new Response("", { status: 500 })),
    );
    fireEvent.click(button("Stretch: done"));
    await screen.findByRole("button", { name: "Skip: Stretch" });
    await waitFor(() => expect(screen.queryByText("7 days")).toBeNull());
  });

  it("AC3.8: isn't shown on a past day", async () => {
    server.habits = [withStreak(listed(1, "Stretch"), 5)];
    await openYesterday();
    expect(visible(/\bdays?\b/)).toEqual([]);
  });
});

describe("going to a past day", () => {
  it("AC2.6, AC2.10: shows what was due then, and saves on that day", async () => {
    await openYesterday();
    screen.getByText("Wednesday 23 December");
    expect(count()).toBe("1 of 2");
    fireEvent.click(button("Stretch: done"));
    await waitFor(() => expect(count()).toBe("2 of 2"));
    fireEvent.click(button("Swim: done"));
    fireEvent.click(await screen.findByRole("button", { name: "Skip: Swim" }));
    await screen.findByRole("button", { name: "Undo: Swim" });
    expect(new Set(changes().map((r) => r.split("/").at(-1)))).toEqual(
      new Set(["2026-12-23"]),
    );
    screen.getByText("Wednesday 23 December");
    expect(server.habits.map((h) => h.status)).toEqual(["open", "open"]);
  });

  it("AC2.11: can't add, rename or edit there, and Yuyu is quiet", async () => {
    server.notDue = [listed(9, "Fridays")];
    await open();
    screen.getByText("Other habits");
    fireEvent.change(screen.getByLabelText("Habit name"), {
      target: { value: "Half typed" },
    });
    const line = screen.getByText(/page is still blank/);
    fireEvent.click(back());
    await heading("Yesterday's menu");
    none(/^(Rename|Edit|Restore|Add habit)/);
    expect(visible("Other habits")).toEqual([]);
    expect(line.parentElement?.className).toContain("invisible");

    fireEvent.click(button("Today"));
    await heading("Today's menu");
    expect(screen.getByLabelText<HTMLInputElement>("Habit name").value).toBe(
      "Half typed",
    );
    expect(line.parentElement?.className).not.toContain("invisible");
  });

  it("AC2.10: stops at the first day and at today, and keeps the focus", async () => {
    await open();
    expect([off(back()), off(next())]).toEqual([false, true]);
    fireEvent.click(next());
    back().focus();
    for (const title of ["Yesterday's", "Tuesday's", "Monday's"]) {
      fireEvent.click(back());
      await heading(`${title} menu`);
      expect(document.activeElement).toBe(back());
    }
    expect([off(back()), off(next())]).toEqual([true, false]);
    fireEvent.click(back());
    await tick();
    expect(server.requests.filter((r) => r.includes("days"))).toHaveLength(3);
    screen.getByText("Monday 21 December");

    button("Today").focus();
    fireEvent.click(button("Today"));
    await heading("Today's menu");
    none("Today");
    expect(document.activeElement).toBe(back());
  });

  it("can't go back before there are habits", async () => {
    server.habits = [];
    server.firstDay = "2026-12-24";
    await open();
    expect(off(back())).toBe(true);
  });

  it("adds up quick clicks, and never mixes two days", async () => {
    await open();
    server.hold = true;
    fireEvent.click(back());
    await waitFor(() => expect(server.waiting).toHaveLength(1));
    fireEvent.click(back());
    fireEvent.click(back());
    // Until the answer is there, today stays, and can't be clicked.
    screen.getByText("Thursday 24 December");
    expect(button("Read: done").closest("[inert]")).not.toBeNull();
    server.letGo();
    await heading("Monday's menu");
    button("Monday habit: done");
    none("Read: done");
    none("Tuesday habit: done");
    expect(button("Monday habit: done").closest("[inert]")).toBeNull();
    expect(server.requests).not.toContain("GET /api/days/2026-12-22");
  });

  it("goes back and forth quickly", async () => {
    await open();
    fireEvent.click(back());
    fireEvent.click(back());
    fireEvent.click(next());
    await heading("Yesterday's menu");
    await tick();
    screen.getByText("Wednesday 23 December");
    button("Swim: done");
  });

  it("stays on its day when the other one can't be loaded", async () => {
    await open();
    server.down = true;
    fireEvent.click(back());
    await screen
      .findByText("Something went wrong on the server.")
      .catch(() => screen.findByText("Can't reach the server."));
    screen.getByText("Thursday 24 December");
    expect(button("Read: done").closest("[inert]")).toBeNull();
    server.down = false;
    fireEvent.click(back());
    await heading("Yesterday's menu");
  });

  it("AC5.3: doesn't leave while a tick turns out to have failed", async () => {
    await open();
    server.hold = true;
    fireEvent.click(button("Stretch: done"));
    fireEvent.click(back());
    server.down = true;
    server.letGo();
    await screen.findByRole("button", { name: "Try again: Stretch" });
    await tick();
    screen.getByText("Thursday 24 December");
    // It was seen now, so another click does leave.
    server.down = false;
    fireEvent.click(back());
    await heading("Yesterday's menu");
  });

  it("saves a name that was being typed before it leaves", async () => {
    await open();
    fireEvent.click(button("Rename: Stretch"));
    const field = screen.getByLabelText("New name");
    fireEvent.change(field, { target: { value: "Stretch well" } });
    fireEvent.pointerDown(back());
    field.blur();
    back().focus();
    fireEvent.pointerUp(back());
    fireEvent.click(back());
    await heading("Yesterday's menu");
    expect(server.habits[0]?.name).toBe("Stretch well");
    expect(server.requests.at(-1)).toBe("GET /api/days/2026-12-23");
  });
});

describe("midnight", () => {
  const comeBack = () => fireEvent(document, new Event("visibilitychange"));

  it("AC2.12: stays on a past day, with a new day to go forward to", async () => {
    await openYesterday();
    server.startDay("2026-12-25");
    comeBack();
    await heading("Wednesday's menu");
    fireEvent.click(button("Stretch: done"));
    await waitFor(() => expect(count()).toBe("2 of 2"));
    screen.getByText("Wednesday 23 December");
    fireEvent.click(next());
    await heading("Yesterday's menu");
    fireEvent.click(next());
    await heading("Today's menu");
    screen.getByText("Friday 25 December");
  });

  it("shows the day that was asked for, also if it isn't today any more", async () => {
    await openYesterday();
    server.startDay("2026-12-25");
    fireEvent.click(next());
    await screen.findByText("Thursday 24 December");
    await heading("Yesterday's menu");
    fireEvent.click(button("Today"));
    await screen.findByText("Friday 25 December");
  });

  /** The second change to arrive fails. Everything else works. */
  const failSecondChange = () => {
    let count = 0;
    vi.stubGlobal("fetch", (path: string, init?: RequestInit) =>
      init?.method && ++count === 2
        ? Promise.resolve(new Response("", { status: 500 }))
        : server.fetch(path, init),
    );
  };

  it("AC5.3: goes back to a tick that failed after the page moved on", async () => {
    await open();
    server.startDay("2026-12-25");
    failSecondChange();
    fireEvent.click(button("Stretch: done"));
    fireEvent.click(button("Read: done"));
    const again = await screen.findByRole("button", {
      name: "Try again: Read",
    });
    screen.getByText("Thursday 24 December");
    fireEvent.click(again);
    await waitFor(() => expect(count()).toBe("2 of 2"));
    expect(server.habits.map((h) => h.status)).toEqual(["open", "open"]);
  });

  it("AC5.3: does so too when a reload was moving it on", async () => {
    await open();
    server.startDay("2026-12-25");
    server.hold = true;
    comeBack();
    await waitFor(() => expect(server.waiting).toHaveLength(1));
    fireEvent.click(button("Read: done"));
    vi.stubGlobal("fetch", (path: string, init?: RequestInit) =>
      init?.method
        ? Promise.resolve(new Response("", { status: 500 }))
        : server.fetch(path, init),
    );
    server.letGo();
    await screen.findByRole("button", { name: "Try again: Read" });
    screen.getByText("Thursday 24 December");
  });

  it.each([
    ["today", "Friday 25 December"],
    ["a past day", "Wednesday 23 December"],
  ])(
    "AC2.12: after a late tick on %s whose answer got lost, shows %s",
    async (from, shown) => {
      await open();
      if (from !== "today") {
        fireEvent.click(back());
        await heading("Yesterday's menu");
      }
      server.startDay("2026-12-25");
      vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
        const answer = await server.fetch(path, init);
        if (init?.method) throw new TypeError("connection lost");
        return answer;
      });
      fireEvent.click(button("Stretch: done"));
      await screen.findByText(shown);
      await tick();
      screen.getByText(shown);
      none(/^Try again/);
    },
  );

  it("AC5.3: keeps a tick that failed on its day, and saves it there", async () => {
    await open();
    server.startDay("2026-12-25");
    vi.stubGlobal("fetch", (path: string, init?: RequestInit) =>
      init?.method
        ? Promise.resolve(new Response("", { status: 500 }))
        : server.fetch(path, init),
    );
    fireEvent.click(button("Stretch: done"));
    await heading("Yesterday's menu");
    vi.stubGlobal("fetch", server.fetch);
    fireEvent.click(button("Try again: Stretch"));
    await waitFor(() => expect(count()).toBe("1 of 2"));
    screen.getByText("Thursday 24 December");
    expect(server.past["2026-12-24"]?.[0]?.status).toBe("done");
    expect(server.habits[0]?.status).toBe("open");
  });
});
