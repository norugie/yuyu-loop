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
import { weekdayNames } from "./dates";
import { fakeServer, listed } from "./fake-server";

// Thursday 24 December is today.
let server: ReturnType<typeof fakeServer>;
beforeEach(() => {
  server = fakeServer();
  server.firstDay = "2026-02-02";
  vi.stubGlobal("fetch", server.fetch);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

const button = (name: string) => screen.getByRole("button", { name });
const month = (name = "December") => screen.findByRole("table", { name });
const blockOf = async (text: string) =>
  (await screen.findByText(text)).parentElement as HTMLElement;
describe("the month", () => {
  it("AC18.1: gives each day a color for how much was done", async () => {
    server.totals = {
      "2026-12-01": { done: 0, counted: 0 },
      "2026-12-02": { done: 0, counted: 5 },
      "2026-12-03": { done: 1, counted: 5 },
      "2026-12-04": { done: 2, counted: 5 },
      "2026-12-05": { done: 4, counted: 5 },
      "2026-12-06": { done: 5, counted: 5 },
    };
    render(<App />);
    const words = [
      ["1 December, nothing due", "bg-month-0"],
      ["2 December, 0 of 5 done", "bg-month-0"],
      ["3 December, 1 of 5 done", "bg-month-1"],
      ["4 December, 2 of 5 done", "bg-month-2"],
      ["5 December, 4 of 5 done", "bg-month-3"],
      ["6 December, 5 of 5 done", "bg-month-4"],
      ["25 December", "bg-month-to-come"],
    ] as const;
    for (const [text, color] of words) {
      expect((await blockOf(text)).className).toContain(` ${color}`);
    }
  });

  it.each([
    ["2026-02-28", "February", 4, "Sunday"],
    ["2026-12-24", "December", 5, "Tuesday"],
    ["2026-08-31", "August", 6, "Saturday"],
  ])(
    "AC18.1: %s is in %s, with %i weeks from a %s",
    async (date, name, weeks, first) => {
      server.date = date;
      render(<App />);
      const table = await month(name);
      const [head, ...rows] = within(table).getAllByRole("row");
      expect(rows).toHaveLength(weeks);
      const column = [...(rows[0]?.children ?? [])].findIndex((cell) =>
        cell.textContent?.startsWith(`1 ${name}`),
      );
      expect(head?.children[column]?.textContent).toContain(first);
      expect(head?.children[0]?.textContent).toBe("SuSunday");
      for (const row of rows) expect(row.children).toHaveLength(7);
    },
  );

  it("AC18.4: has nothing to click or to focus", async () => {
    render(<App />);
    const table = await month();
    expect(
      table.querySelectorAll("button, a, input, [tabindex], [role], svg"),
    ).toHaveLength(0);
  });

  it("AC18.5: has a scale from the palest color to the strongest", async () => {
    render(<App />);
    await month();
    const scale = screen.getByText("Less").parentElement;
    expect(scale?.textContent).toBe("LessMore");
    expect(scale?.getAttribute("aria-hidden")).toBe("true");
    const colors = [...(scale?.children ?? [])]
      .slice(1, -1)
      .map(({ className }) => className.match(/bg-month-\S+/)?.[0]);
    expect(colors).toEqual([0, 1, 2, 3, 4].map((step) => `bg-month-${step}`));
  });

  it("AC18.5: is a table with full names, and never read out unasked", async () => {
    render(<App />);
    const table = await month();
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map(
          (head) =>
            head.querySelector(":scope > :not([aria-hidden])")?.textContent,
        ),
    ).toEqual(weekdayNames);
    expect(table.querySelectorAll("th > [aria-hidden=true]")).toHaveLength(7);
    expect(
      table.closest("[aria-live], [role=status], [role=alert], [role=log]"),
    ).toBeNull();
  });

  it("isn't there before the first habit", async () => {
    server.habits = [];
    server.firstDay = null as never;
    render(<App />);
    await screen.findByRole("button", { name: "Add habit" });
    expect(screen.queryByRole("table")).toBeNull();
  });
});

describe("AC18.3: the month follows", () => {
  it("a tick, undoing it, and a skip", async () => {
    render(<App />);
    await screen.findByText("24 December, 0 of 2 done");
    fireEvent.click(button("Stretch: done"));
    await screen.findByText("24 December, 1 of 2 done");
    fireEvent.click(button("Stretch: done"));
    await screen.findByText("24 December, 0 of 2 done");
    fireEvent.click(button("Skip: Stretch"));
    await screen.findByText("24 December, 0 of 1 done");
  });

  it("a correction of a past day, also in another month", async () => {
    server.date = "2026-12-01";
    server.past = { "2026-11-30": [listed(1, "Stretch")] };
    render(<App />);
    await month();
    fireEvent.click(button("Previous day"));
    await month("November");
    await screen.findByText("30 November, 0 of 1 done");
    fireEvent.click(button("Stretch: done"));
    await screen.findByText("30 November, 1 of 1 done");
    fireEvent.click(button("Today"));
    await month();
  });

  it("the day being looked at, without loading a month twice", async () => {
    server.date = "2027-01-01";
    render(<App />);
    await month("January");
    fireEvent.click(button("Previous day"));
    await month("December 2026");
    await screen.findByText("31 December, nothing due");
    expect(server.monthRequests).toEqual(["2027-01", "2026-12"]);
  });

  it("the Overview when it is opened again, with one request", async () => {
    render(<App />);
    await screen.findByText("24 December, 0 of 2 done");
    fireEvent.click(screen.getByRole("link", { name: "Habits" }));
    await screen.findByRole("button", { name: "Edit: Read" });
    server.monthRequests = [];
    fireEvent.click(screen.getByRole("link", { name: "Overview" }));
    await waitFor(() => expect(server.monthRequests).not.toHaveLength(0));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(server.monthRequests).toEqual(["2026-12"]);
  });

  it("a change made on the Habits page", async () => {
    render(<App />);
    await screen.findByText("24 December, 0 of 2 done");
    fireEvent.click(screen.getByRole("link", { name: "Habits" }));
    fireEvent.click(await screen.findByRole("button", { name: "Edit: Read" }));
    fireEvent.click(button("Archive"));
    await screen.findByRole("button", { name: "Restore: Read" });
    fireEvent.click(screen.getByRole("link", { name: "Overview" }));
    await screen.findByText("24 December, 0 of 1 done");
  });
});

describe("AC18.6: when the month can't be loaded", () => {
  it("says so without an alert, and the habits still work", async () => {
    server.monthDown = true;
    render(<App />);
    await screen.findByText("Couldn't load this month");
    expect((await blockOf("24 December")).className).toContain("to-come");
    fireEvent.click(button("Stretch: done"));
    await waitFor(() => expect(server.habits[0]?.status).toBe("done"));
    expect(screen.queryAllByRole("alert").map((a) => a.textContent)).toEqual([
      "",
    ]);
    server.monthDown = false;
    fireEvent(document, new Event("visibilitychange"));
    await screen.findByText("24 December, 1 of 2 done");
    expect(screen.queryByText("Couldn't load this month")).toBeNull();
  });

  it("doesn't say so about another month that is still loading", async () => {
    server.date = "2026-12-01";
    server.monthDown = true;
    render(<App />);
    await screen.findByText("Couldn't load this month");
    vi.stubGlobal("fetch", (path: string, init?: RequestInit) =>
      path.startsWith("/api/months/")
        ? new Promise(() => {})
        : server.fetch(path, init),
    );
    fireEvent.click(button("Previous day"));
    await month("November");
    expect(screen.queryByText("Couldn't load this month")).toBeNull();
  });

  it("never keeps an old color beside a changed tick", async () => {
    render(<App />);
    await screen.findByText("24 December, 0 of 2 done");
    vi.stubGlobal("fetch", (path: string, init?: RequestInit) =>
      init?.method
        ? server.fetch(path, init)
        : Promise.reject(new TypeError("connection lost")),
    );
    fireEvent.click(button("Stretch: done"));
    await screen.findByText("Couldn't load this month");
    expect(screen.queryByText("24 December, 0 of 2 done")).toBeNull();
  });

  it("ignores an answer that arrives after a newer one", async () => {
    render(<App />);
    await screen.findByText("24 December, 0 of 2 done");
    const answers: (() => void)[] = [];
    vi.stubGlobal("fetch", (path: string, init?: RequestInit) => {
      if (!path.startsWith("/api/months/")) return server.fetch(path, init);
      const answer = server.fetch(path);
      return new Promise((resolve) => answers.push(() => resolve(answer)));
    });
    fireEvent.click(button("Stretch: done"));
    await waitFor(() => expect(answers).toHaveLength(1));
    fireEvent.click(button("Read: done"));
    await waitFor(() => expect(answers).toHaveLength(2));
    answers[1]?.();
    await screen.findByText("24 December, 2 of 2 done");
    answers[0]?.();
    await new Promise((resolve) => setTimeout(resolve, 5));
    screen.getByText("24 December, 2 of 2 done");
  });
});
