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
import { fakeServer, listed } from "./fake-server";

// Thursday 24 December is today.
let server: ReturnType<typeof fakeServer>;
beforeEach(() => {
  server = fakeServer();
  server.firstDay = "2026-10-05";
  server.habits = [
    {
      ...listed(1, "Stretch"),
      progress: { streak: 2, longest: 8, last30: { done: 26, counted: 30 } },
    },
    listed(2, "Read"),
  ];
  server.past = { "2026-12-23": [listed(1, "Stretch")] };
  vi.stubGlobal("fetch", server.fetch);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

const button = (name: string) => screen.getByRole("button", { name });
async function open(habit: string) {
  render(<App />);
  fireEvent.click(
    await screen.findByRole("button", { name: `Edit: ${habit}` }),
  );
}
const numbers = () =>
  screen
    .queryAllByRole("term")
    .map((term) => [term.textContent, term.nextElementSibling?.textContent]);

describe("AC3.5, AC3.6: the numbers under a habit's form", () => {
  it("are the longest streak and the last 30 days, and no calendar", async () => {
    await open("Stretch");
    expect(numbers()).toEqual([
      ["Longest streak", "8 days"],
      ["Last 30 days", "26 of 30"],
    ]);
    expect(button("Edit: Stretch").closest("li")?.querySelector("table")).toBe(
      null,
    );
    expect(server.requests).toEqual(["GET /api/today"]);
  });

  it("aren't there before anything counts", async () => {
    await open("Read");
    button("Save");
    expect(numbers()).toEqual([]);
  });

  it("are there for a habit that isn't due today", async () => {
    const progress = { streak: 1, longest: 1, last30: { done: 1, counted: 4 } };
    server.notDue = [{ ...listed(3, "Swim"), weekdays: [1], progress }];
    window.history.replaceState(null, "", "/habits");
    await open("Swim");
    expect(numbers()).toEqual([
      ["Longest streak", "1 day"],
      ["Last 30 days", "1 of 4"],
    ]);
  });

  it("go away when a tick may have changed them and they can't be loaded", async () => {
    await open("Stretch");
    vi.stubGlobal("fetch", (path: string, init?: RequestInit) =>
      init?.method
        ? server.fetch(path, init)
        : Promise.reject(new TypeError("connection lost")),
    );
    fireEvent.click(button("Stretch: done"));
    await waitFor(() => expect(numbers()).toEqual([]));
    button("Save");
  });
});

describe("going to a past day and back", () => {
  it("AC1.12: keeps the form and what was typed", async () => {
    await open("Stretch");
    const field = () =>
      screen.getAllByLabelText<HTMLInputElement>("Habit name")[0];
    fireEvent.change(field() as Element, { target: { value: "Half typed" } });
    fireEvent.click(screen.getAllByLabelText("Monday")[0] as Element);
    fireEvent.click(button("Previous day"));
    await screen.findByRole("heading", { name: "Yesterday's menu" });
    fireEvent.click(button("Today"));
    await screen.findByRole("heading", { name: "Today's menu" });
    expect(field()?.value).toBe("Half typed");
    expect(
      screen.getAllByLabelText<HTMLInputElement>("Monday")[0]?.checked,
    ).toBe(false);
    expect(server.habits[0]?.name).toBe("Stretch");
  });

  it("leaves the focus on the arrow when a name is still open", async () => {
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
