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

let server: ReturnType<typeof fakeServer>;
const today = "2026-12-24";

beforeEach(() => {
  server = fakeServer();
  vi.stubGlobal("fetch", server.fetch);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

const button = (name: string) => screen.getByRole("button", { name });
const field = (name: string) =>
  screen.getByRole<HTMLInputElement>("textbox", { name });
const type = (name: string, value: string) =>
  fireEvent.change(field(name), { target: { value } });
const retry = () => fireEvent.click(button("Try again"));
const unreachable = "Can't reach the server.";

async function open() {
  render(<App />);
  await screen.findByText("0 of 2");
  await screen.findByText("24 December, 0 of 2 done");
  await waitFor(() => expect(field("Steps, this day").value).toBe("0"));
}

/** Keeps every text of the message, also one that is gone at once. */
function recordMessages() {
  const seen = new Set<string>();
  const observer = new MutationObserver(() => {
    const status = document.querySelector("[data-floating] [role=status]");
    if (status?.textContent) seen.add(status.textContent);
  });
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
  });
  return seen;
}

/** Answers for the numbers and the month come later than those for the day. */
function slowParts() {
  vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
    if (/numbers|months/.test(path)) {
      await new Promise((resolve) =>
        setTimeout(resolve, path.includes("months") ? 120 : 60),
      );
    }
    return server.fetch(path, init);
  });
}

describe("AC5.3: when the server can't be reached", () => {
  it.each(["the retry", "coming back to the page"])(
    "never says that something failed when %s works",
    async (way) => {
      await open();
      server.down = true;
      fireEvent(document, new Event("visibilitychange"));
      await screen.findByText(unreachable);
      await new Promise((resolve) => setTimeout(resolve, 20));
      server.down = false;
      slowParts();
      const seen = recordMessages();
      if (way === "the retry") retry();
      else fireEvent(document, new Event("visibilitychange"));
      await waitFor(() => expect(screen.queryByText("Try again")).toBeNull());
      await screen.findByText("24 December, 0 of 2 done");
      seen.delete("Checking…");
      seen.delete(unreachable);
      expect([...seen]).toEqual([]);
    },
  );

  it("waits for the month before it says how the retry went", async () => {
    server.monthDown = true;
    render(<App />);
    await screen.findByText("Couldn't load the month.");
    slowParts();
    server.monthDown = false;
    const seen = recordMessages();
    retry();
    await screen.findByText("24 December, 0 of 2 done");
    expect([...seen]).toEqual(["Checking…"]);
  });

  it("AC2.12: saves a failed tick after midnight, then shows the new day", async () => {
    await open();
    server.down = true;
    fireEvent.click(button("Stretch: done"));
    await screen.findByText(unreachable);
    server.down = false;
    server.startDay("2026-12-25");
    retry();
    await screen.findByText("Friday 25 December");
    expect(server.past[today]?.[0]?.status).toBe("done");
    expect(button("Stretch: done").getAttribute("aria-pressed")).toBe("false");
  });

  it("AC2.12: shows the new day when a failed tick was saved after all", async () => {
    await open();
    server.down = true;
    fireEvent.click(button("Stretch: done"));
    await screen.findByText(unreachable);
    server.down = false;
    server.habits = [listed(1, "Stretch", "done"), listed(2, "Read")];
    server.startDay("2026-12-25");
    retry();
    await screen.findByText("Friday 25 December");
  });

  it("says so once at opening, and one retry loads every part", async () => {
    server.down = true;
    render(<App />);
    await screen.findByText(unreachable);
    expect(screen.getAllByText(/^(Can't|Couldn't)/)).toHaveLength(1);
    server.down = false;
    retry();
    await screen.findByText("24 December, 0 of 2 done");
    await waitFor(() => expect(field("Steps, this day").value).toBe("0"));
    expect(screen.queryByText(unreachable)).toBeNull();
  });

  it("says so once when nothing can be loaded again, and keeps the list", async () => {
    await open();
    server.down = true;
    fireEvent(document, new Event("visibilitychange"));
    await screen.findByText(unreachable);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.getAllByText(/^(Can't|Couldn't)/)).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: /^Try again/ })).toHaveLength(
      1,
    );
    expect(button("Read: done")).toBeTruthy();
  });

  it("marks what isn't saved, and one retry saves it all, once", async () => {
    await open();
    server.down = true;
    fireEvent.click(button("Stretch: done"));
    fireEvent.click(button("Add a glass"));
    fireEvent.click(button("Set target: Steps"));
    type("Steps, target", "8000");
    fireEvent.click(button("Save target: Steps"));
    await screen.findByText("Couldn't save the target");
    await screen.findByText(unreachable);
    expect(screen.getAllByText("Couldn't save")).toHaveLength(2);
    expect(screen.queryByText(/^Couldn't load/)).toBeNull();
    expect(button("Stretch: done").getAttribute("aria-pressed")).toBe("false");

    server.down = false;
    server.requests = [];
    retry();
    await screen.findByText("24 December, 1 of 3 done");
    await waitFor(() =>
      expect(screen.queryByText(/^Can't|^Couldn't/)).toBeNull(),
    );
    expect(button("Stretch: done").getAttribute("aria-pressed")).toBe("true");
    expect(server.numbers.amounts).toEqual({ [today]: { water: 1 } });
    expect(server.numbers.targets).toEqual({ steps: 8000 });
    expect(server.requests.filter((r) => r.startsWith("PUT"))).toHaveLength(1);
    expect(server.numbers.requests).toHaveLength(2);
  });

  it("sends nothing while a retry still can't load anything", async () => {
    await open();
    server.down = true;
    fireEvent.click(button("Stretch: done"));
    await screen.findByText(unreachable);
    server.requests = [];
    retry();
    await screen.findByText("Checking…");
    await screen.findByText(unreachable);
    expect(server.requests.some((r) => r.startsWith("PUT"))).toBe(false);
    expect(button("Try again: Stretch")).toBeTruthy();
  });

  it("keeps what was typed, also after the retry", async () => {
    await open();
    server.down = true;
    type("Habit name", "Swim");
    fireEvent.click(button("Add habit"));
    await screen.findByText("Couldn't save. Try again.");
    await screen.findByText(unreachable);
    fireEvent.click(button("Rename: Read"));
    type("New name", "Read more");
    fireEvent.keyDown(field("New name"), { key: "Enter" });
    await screen.findByLabelText("Try again to change Read");
    type("Steps, this day", "500");
    fireEvent.click(button("Save: Steps"));
    await waitFor(() => expect(field("Steps, this day").value).toBe("500"));

    server.down = false;
    retry();
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Try again" })).toBeNull(),
    );
    expect(field("Habit name").value).toBe("Swim");
    expect(field("New name").value).toBe("Read more");
    await waitFor(() =>
      expect(server.numbers.amounts).toEqual({ [today]: { steps: 500 } }),
    );
  });

  it("keeps the keyboard's place when the message goes away", async () => {
    await open();
    server.down = true;
    fireEvent(document, new Event("visibilitychange"));
    (await screen.findByRole("button", { name: "Try again" })).focus();
    server.down = false;
    retry();
    await waitFor(() => expect(screen.queryByText("Try again")).toBeNull());
    expect(document.activeElement?.textContent).toBe("Today's menu");
  });
});

it("AC5.3: says what is missing when only a part can't be loaded", async () => {
  server.monthDown = true;
  server.numbers.down = true;
  render(<App />);
  await screen.findByText("Couldn't load water, steps, focus and the month.");
  expect(screen.getAllByText(/^(Can't|Couldn't)/)).toHaveLength(1);
  fireEvent.click(button("Stretch: done"));
  await screen.findByText("1 of 2");
  server.monthDown = false;
  retry();
  await screen.findByText("Couldn't load water, steps and focus.");
  server.numbers.down = false;
  retry();
  await waitFor(() => expect(screen.queryByText(/^Couldn't/)).toBeNull());
});

it.each(["/", "/habits"])(
  "AC5.2: names the field for the first habit on %s, and only then",
  async (page) => {
    server.habits = [];
    server.firstDay = null;
    window.history.replaceState(null, "", page);
    render(<App />);
    const label = await screen.findByText("Habit name");
    expect(label.className).not.toContain("sr-only");
    type("Habit name", "Swim");
    fireEvent.click(button("Add habit"));
    await screen.findByRole("button", { name: "Rename: Swim" });
    expect(screen.getByText("Habit name").className).toContain("sr-only");
  },
);

it("AC5.4: has a way past the links, first on the page", async () => {
  await open();
  const [first] = within(document.body).getAllByRole("link");
  expect(first?.textContent).toBe("Skip to content");
  expect(first?.getAttribute("href")).toBe(`#${screen.getByRole("main").id}`);
});
