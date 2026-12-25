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
import { App } from "./App";
import { fakeServer, listed } from "./fake-server";

// Thursday 24 December is today.
let server: ReturnType<typeof fakeServer>;
beforeEach(() => {
  server = fakeServer();
  server.firstDay = "2026-10-05";
  server.days = {
    "2026-12-03": "done",
    "2026-12-10": "missed",
    "2026-12-21": "missed",
    "2026-12-22": "done",
    "2026-12-23": "skipped",
  };
  server.numbers = { streak: 0, longest: 8, last30: { done: 26, counted: 30 } };
  server.past = { "2026-12-21": [listed(1, "Stretch")] };
  vi.stubGlobal("fetch", server.fetch);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const button = (name: string) => screen.getByRole("button", { name });
const calendar = () => within(screen.getByRole("table"));
const dayButtons = () => calendar().queryAllByRole("button");
const day = (name: string) => calendar().findByRole("button", { name });
const off = (element: HTMLElement) =>
  element.getAttribute("aria-disabled") === "true";
const months = () =>
  server.requests.flatMap((r) => r.match(/months\/(.+)/)?.[1] ?? []);
const history = () => screen.getByRole("region", { name: "History: Stretch" });
/** Every request for a month waits until the test answers it. */
function holdMonths() {
  const waiting: { path: string; answer: () => void; fail: () => void }[] = [];
  vi.stubGlobal("fetch", (path: string, init?: RequestInit) =>
    path.includes("/months/")
      ? new Promise((resolve, reject) =>
          waiting.push({
            path,
            answer: () => resolve(server.fetch(path)),
            fail: () => reject(new TypeError("connection lost")),
          }),
        )
      : server.fetch(path, init),
  );
  return waiting;
}

async function open() {
  render(<App />);
  fireEvent.click(await screen.findByRole("button", { name: "Edit: Stretch" }));
}

describe("the calendar", () => {
  it("AC3.7: says what each day was, with the numbers", async () => {
    await open();
    await day("Tuesday 22 December, done");
    await day("Wednesday 23 December, skipped");
    await day("Monday 21 December, open");
    calendar().getByText("Thursday 24 December, open");
    calendar().getByText("Friday 4 December, not due");
    calendar().getByText("Friday 25 December");
    screen.getByText("December 2026");
    expect(history().textContent).toContain("Longest streak8 days");
    expect(history().textContent).toContain("Last 30 days26 of 30");
    expect(history().textContent).not.toMatch(/miss|fail|lost/i);
  });

  it("starts weeks on Sunday, with each day under its own", async () => {
    await open();
    const rows = calendar().getAllByRole("row");
    expect(rows).toHaveLength(6);
    const texts = (row?: HTMLElement) =>
      [...(row?.children ?? [])].map((c) => c.firstElementChild?.textContent);
    expect(texts(rows[0])[0]).toBe("Su");
    const column = [...(rows[1]?.children ?? [])].findIndex((cell) =>
      cell.textContent?.includes("Tuesday 1 December"),
    );
    expect(column).toBe(2);
  });

  it("shows no numbers when there are none", async () => {
    server.numbers = { streak: 0, longest: 0, last30: null };
    await open();
    await day("Tuesday 22 December, done");
    expect(history().textContent).not.toMatch(/streak|Last/);
  });

  it("goes from the first month to this one, and keeps the focus", async () => {
    await open();
    await day("Tuesday 22 December, done");
    expect(off(button("Next month"))).toBe(true);
    fireEvent.click(button("Next month"));
    const back = button("Previous month");
    back.focus();
    fireEvent.click(back);
    fireEvent.click(back);
    fireEvent.click(back);
    await screen.findByText("October 2026");
    expect(off(back)).toBe(true);
    expect(document.activeElement).toBe(back);
    expect(months()).not.toContain("2026-09");
    fireEvent.click(button("Next month"));
    await screen.findByText("November 2026");
  });

  it("ignores an answer for a month that isn't shown any more", async () => {
    await open();
    await day("Tuesday 22 December, done");
    server.days["2026-11-05"] = "done";
    const waiting = holdMonths();
    fireEvent.click(button("Previous month"));
    fireEvent.click(button("Next month"));
    fireEvent.click(button("Previous month"));
    const [first, second, third] = waiting;
    third?.answer();
    await day("Thursday 5 November, done");
    second?.answer();
    first?.fail();
    await new Promise((resolve) => setTimeout(resolve, 5));
    screen.getByText("November 2026");
    await day("Thursday 5 November, done");
  });

  it("follows ticks, skips and a change of days", async () => {
    await open();
    await day("Tuesday 22 December, done");
    server.numbers = { streak: 0, longest: 9, last30: null };
    server.days["2026-12-24"] = "done";
    fireEvent.click(button("Stretch: done"));
    await calendar().findByText("Thursday 24 December, done");
    await screen.findByText("9 days");
    server.days["2026-12-24"] = "skipped";
    fireEvent.click(button("Stretch: done"));
    await calendar().findByText("Thursday 24 December, skipped");
  });

  it("AC3.10: says when it can't be loaded, and the form still works", async () => {
    const waiting = holdMonths();
    await open();
    waiting[0]?.fail();
    await screen.findByText("Couldn't load this month");
    const again = button("Try again");
    again.focus();
    fireEvent.click(again);
    waiting[1]?.answer();
    await day("Tuesday 22 December, done");
    expect(document.activeElement).toBe(button("Previous month"));

    fireEvent.click(button("Previous month"));
    waiting.at(-1)?.fail();
    await screen.findByText("Couldn't load this month");
    fireEvent.change(screen.getAllByLabelText("Habit name")[0] as Element, {
      target: { value: "Stretch well" },
    });
    fireEvent.click(button("Save"));
    await waitFor(() =>
      expect(server.habits.find((h) => h.id === 1)?.name).toBe("Stretch well"),
    );
  });

  it("is one stop for Tab, and the arrow keys go from day to day", async () => {
    await open();
    const last = await day("Wednesday 23 December, skipped");
    const stops = () => dayButtons().filter((b) => b.tabIndex === 0);
    expect(stops()).toEqual([last]);
    const press = async (key: string, name: string) => {
      fireEvent.keyDown(document.activeElement as Element, { key });
      expect(document.activeElement).toBe(await day(name));
      expect(stops()).toEqual([document.activeElement]);
    };
    last.focus();
    await press("ArrowRight", "Wednesday 23 December, skipped");
    await press("ArrowLeft", "Tuesday 22 December, done");
    await press("ArrowLeft", "Monday 21 December, open");
    // The days in between weren't due, so it skips them.
    await press("ArrowLeft", "Thursday 10 December, open");
    await press("ArrowUp", "Thursday 3 December, done");
    await press("ArrowUp", "Thursday 3 December, done");
    await press("ArrowDown", "Thursday 10 December, open");
  });
});

describe("the keyboard's place", () => {
  it("goes to the arrows when the calendar can't be loaded again", async () => {
    await open();
    (await day("Tuesday 22 December, done")).focus();
    const waiting = holdMonths();
    fireEvent(document, new Event("visibilitychange"));
    await waitFor(() => expect(waiting).toHaveLength(1));
    waiting[0]?.fail();
    await screen.findByText("Couldn't load this month");
    expect(document.activeElement).toBe(button("Previous month"));
  });

  it("leaves the browser's own shortcuts alone", async () => {
    await open();
    const last = await day("Wednesday 23 December, skipped");
    last.focus();
    // False would mean that the browser no longer gets the key.
    expect(fireEvent.keyDown(last, { key: "ArrowLeft", altKey: true })).toBe(
      true,
    );
    expect(document.activeElement).toBe(last);
  });

  it("stays on the arrow when a name is still open on the way back", async () => {
    render(<App />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Rename: Stretch" }),
    );
    server.down = true;
    const field = screen.getByLabelText("New name");
    fireEvent.change(field, { target: { value: "Stretch well" } });
    // Leaving the field saves it, and that fails.
    button("Previous day").focus();
    await screen.findByText("Couldn't save");
    server.down = false;
    fireEvent.click(button("Previous day"));
    await screen.findByRole("heading", { name: "Yesterday's menu" });
    button("Next day").focus();
    fireEvent.click(button("Next day"));
    await screen.findByRole("heading", { name: "Today's menu" });
    expect(document.activeElement).toBe(button("Next day"));
  });
});

it("never shows old marks beside a tick when the list can't be loaded", async () => {
  await open();
  await day("Tuesday 22 December, done");
  vi.stubGlobal("fetch", (path: string, init?: RequestInit) =>
    init?.method
      ? server.fetch(path, init)
      : Promise.reject(new TypeError("connection lost")),
  );
  fireEvent.click(button("Stretch: done"));
  await screen.findByText("Couldn't load this month");
});

describe("clicking a day", () => {
  it("AC3.9: goes to that day, and only past due days can be clicked", async () => {
    await open();
    await day("Monday 21 December, open");
    expect(dayButtons()).toHaveLength(5);
    fireEvent.click(await day("Monday 21 December, open"));
    await screen.findByRole("heading", { name: "Monday's menu" });
    expect(document.activeElement?.textContent).toBe("Monday's menu");
    button("Stretch: done");
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("AC1.12: keeps the form, what was typed, and the month", async () => {
    await open();
    await day("Monday 21 December, open");
    const field = () =>
      screen.getAllByLabelText<HTMLInputElement>("Habit name")[0];
    fireEvent.change(field() as Element, { target: { value: "Half typed" } });
    fireEvent.click(screen.getAllByLabelText("Monday")[0] as Element);
    fireEvent.click(await day("Monday 21 December, open"));
    await screen.findByRole("heading", { name: "Monday's menu" });
    fireEvent.click(button("Stretch: done"));
    await waitFor(() =>
      expect(server.past["2026-12-21"]?.[0]?.status).toBe("done"),
    );
    server.days["2026-12-21"] = "done";
    fireEvent.click(button("Today"));
    await screen.findByRole("heading", { name: "Today's menu" });
    await day("Monday 21 December, done");
    expect(field()?.value).toBe("Half typed");
    expect(
      screen.getAllByLabelText<HTMLInputElement>("Monday")[0]?.checked,
    ).toBe(false);
    expect(server.habits[0]?.name).toBe("Stretch");
  });
});
