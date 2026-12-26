// @vitest-environment happy-dom
import {
  act,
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
const today = "2026-12-24";
let server: ReturnType<typeof fakeServer>;
beforeEach(() => {
  server = fakeServer();
  server.firstDay = "2026-12-01";
  server.past = { "2026-12-23": [listed(1, "Stretch")] };
  vi.stubGlobal("fetch", server.fetch);
});
afterEach(async () => {
  cleanup();
  // What is still being loaded ends here, not at a real server.
  await settle();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const field = (name: string) =>
  screen.getByRole<HTMLInputElement>("textbox", { name });
const card = (name: string) =>
  screen.getByRole("heading", { level: 2, name }).closest("li") as HTMLElement;
const glasses = () =>
  within(card("Water"))
    .queryAllByRole("status")
    .find((status) => /glass/.test(status.textContent));
const type = (name: string, value: string) => {
  field(name).focus();
  fireEvent.change(field(name), { target: { value } });
};
const setTarget = (kind: string, name: string, value: string) => {
  fireEvent.click(button(`Set target: ${kind}`));
  type(name, value);
  fireEvent.click(button(`Save target: ${kind}`));
};
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

async function open() {
  render(<App />);
  await waitFor(() => expect(glasses()?.textContent).toMatch(/\d/));
}

describe("AC17.1: the cards", () => {
  it("show the numbers of the day, without a target of their own", async () => {
    server.numbers.amounts[today] = { water: 1, steps: 8240, focus: 95 };
    await open();
    expect(glasses()?.textContent).toBe("1 glass");
    expect(field("Steps, this day").value).toBe("8240");
    expect(field("Hours, this day").value).toBe("1");
    expect(field("Minutes, this day").value).toBe("35");
    expect(screen.queryByText("Target reached")).toBeNull();
  });

  it("are there before the first habit too", async () => {
    server.habits = [];
    server.firstDay = null as never;
    await open();
    fireEvent.click(button("Add a glass"));
    await waitFor(() =>
      expect(server.numbers.amounts[today]).toEqual({ water: 1 }),
    );
  });

  it("follow the day that is shown", async () => {
    server.numbers.amounts = {
      "2026-12-23": { water: 6 },
      [today]: { water: 2 },
    };
    server.numbers.targets = { water: 8 };
    await open();
    fireEvent.click(button("Previous day"));
    await screen.findByText("Wednesday 23 December");
    await waitFor(() => expect(glasses()?.textContent).toBe("6 of 8 glasses"));
    // A target counts from today on, so it can't be changed here.
    expect(screen.queryByRole("button", { name: /target/i })).toBeNull();
    fireEvent.click(button("Add a glass"));
    await waitFor(() =>
      expect(server.numbers.amounts).toEqual({
        "2026-12-23": { water: 7 },
        [today]: { water: 2 },
      }),
    );
  });
});

describe("AC17.2: water", () => {
  it("goes up and down with a tap, but never below 0", async () => {
    await open();
    expect(button("Take back a glass").getAttribute("aria-disabled")).toBe(
      "true",
    );
    fireEvent.click(button("Take back a glass"));
    fireEvent.click(button("Add a glass"));
    fireEvent.click(button("Add a glass"));
    fireEvent.click(button("Take back a glass"));
    expect(glasses()?.textContent).toBe("1 glass");
    await waitFor(() => expect(screen.queryByText("Saving…")).toBeNull());
    expect(server.numbers.amounts[today]).toEqual({ water: 1 });
  });

  it("stops at the largest number the server takes", async () => {
    server.numbers.amounts[today] = { water: 100 };
    await open();
    fireEvent.click(button("Add a glass"));
    expect(glasses()?.textContent).toBe("100 glasses");
    expect(server.numbers.requests).toEqual([]);
  });

  it("AC17.8: counts every quick tap, with few requests", async () => {
    await open();
    server.numbers.hold = true;
    fireEvent.click(button("Add a glass"));
    await waitFor(() => expect(server.numbers.waiting).toHaveLength(1));
    for (let i = 0; i < 7; i++) fireEvent.click(button("Add a glass"));
    expect(glasses()?.textContent).toBe("8 glasses");
    server.numbers.letGo();
    await waitFor(() => expect(screen.queryByText("Saving…")).toBeNull());
    expect(server.numbers.requests).toEqual([
      `water amounts ${today} 1`,
      `water amounts ${today} 8`,
    ]);
    expect(glasses()?.textContent).toBe("8 glasses");
  });

  it("AC17.8: counts taps that come before the page is drawn again", async () => {
    await open();
    act(() => {
      for (let i = 0; i < 5; i++) button("Add a glass").click();
    });
    expect(glasses()?.textContent).toBe("5 glasses");
    await waitFor(() => expect(screen.queryByText("Saving…")).toBeNull());
    expect(server.numbers.amounts[today]).toEqual({ water: 5 });
  });

  it("AC17.8: doesn't double a glass when an answer gets lost", async () => {
    await open();
    server.numbers.loseAnswers = true;
    fireEvent.click(button("Add a glass"));
    await waitFor(() => expect(screen.queryByText("Saving…")).toBeNull());
    expect(screen.queryByText("Couldn't save")).toBeNull();
    fireEvent.click(button("Add a glass"));
    await waitFor(() => expect(screen.queryByText("Saving…")).toBeNull());
    expect(server.numbers.amounts[today]).toEqual({ water: 2 });
  });

  it("keeps what couldn't be saved, and tries again", async () => {
    await open();
    server.numbers.down = true;
    fireEvent.click(button("Add a glass"));
    fireEvent.click(button("Add a glass"));
    await screen.findByText("Couldn't save");
    expect(glasses()?.textContent).toBe("2 glasses");
    server.numbers.down = false;
    button("Try again: Water").focus();
    fireEvent.click(button("Try again: Water"));
    await waitFor(() =>
      expect(server.numbers.amounts[today]).toEqual({ water: 2 }),
    );
    await waitFor(() => expect(screen.queryByText("Couldn't save")).toBeNull());
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { name: "Water" }),
    );
  });
});

describe("AC17.2, AC17.3: typing", () => {
  it("saves steps with Enter", async () => {
    await open();
    type("Steps, this day", "8,240");
    fireEvent.submit(field("Steps, this day"));
    await waitFor(() =>
      expect(server.numbers.amounts[today]).toEqual({ steps: 8240 }),
    );
    expect(field("Steps, this day").value).toBe("8240");
  });

  it("saves the time once both fields are left, not in between", async () => {
    await open();
    type("Hours, this day", "1");
    field("Minutes, this day").focus();
    await settle();
    expect(server.numbers.requests).toEqual([]);
    type("Minutes, this day", "30");
    field("Minutes, this day").blur();
    await waitFor(() =>
      expect(server.numbers.amounts[today]).toEqual({ focus: 90 }),
    );
  });

  it("saves what was typed on the day it was typed for", async () => {
    await open();
    type("Steps, this day", "500");
    button("Previous day").focus();
    fireEvent.click(button("Previous day"));
    await screen.findByText("Wednesday 23 December");
    expect(server.numbers.amounts).toEqual({ [today]: { steps: 500 } });
    await waitFor(() => expect(field("Steps, this day").value).toBe("0"));
  });

  it("saves only after the click that leaves the field has landed", async () => {
    await open();
    type("Steps, this day", "8.5");
    fireEvent.pointerDown(button("Set target: Focus"));
    act(() => field("Steps, this day").blur());
    // An error or a button that goes away would move what is being clicked.
    expect(screen.queryByText("Type a whole number.")).toBeNull();
    expect(button("Save: Steps")).toBeTruthy();
    fireEvent.pointerUp(button("Set target: Focus"));
    await screen.findByText("Type a whole number.");
  });

  it("doesn't save when only the window loses the focus", async () => {
    await open();
    type("Steps, this day", "82");
    fireEvent.blur(field("Steps, this day"));
    await settle();
    expect(server.numbers.requests).toEqual([]);
    expect(field("Steps, this day").value).toBe("82");
  });

  it("saves what was typed before midnight on its own day", async () => {
    await open();
    type("Steps, this day", "8240");
    server.startDay("2026-12-25");
    fireEvent(document, new Event("visibilitychange"));
    await screen.findByText("Friday 25 December");
    await waitFor(() =>
      expect(server.numbers.amounts).toEqual({ [today]: { steps: 8240 } }),
    );
    expect(field("Steps, this day").value).not.toBe("8240");
  });

  it("sends a failed number again when the same one is typed", async () => {
    await open();
    server.numbers.down = true;
    type("Steps, this day", "500");
    fireEvent.click(button("Save: Steps"));
    await screen.findByText("Couldn't save");
    server.numbers.down = false;
    type("Steps, this day", "50");
    type("Steps, this day", "500");
    fireEvent.click(button("Save: Steps"));
    await waitFor(() =>
      expect(server.numbers.amounts[today]).toEqual({ steps: 500 }),
    );
  });

  it("says what is wrong, saves nothing, and Esc puts it back", async () => {
    server.numbers.amounts[today] = { steps: 100 };
    await open();
    for (const [typed, message] of [
      ["-5", "Use 0 or more."],
      ["8.5", "Type a whole number."],
      ["", "Type a whole number."],
      ["200001", "Keep it to 200,000 steps or fewer."],
    ] as const) {
      type("Steps, this day", typed);
      fireEvent.click(button("Save: Steps"));
      expect(screen.getByText(message)).toBeTruthy();
      expect(field("Steps, this day").getAttribute("aria-invalid")).toBe(
        "true",
      );
    }
    fireEvent.keyDown(field("Steps, this day"), { key: "Escape" });
    expect(field("Steps, this day").value).toBe("100");
    expect(screen.queryByText(/^Keep it to/)).toBeNull();
    type("Hours, this day", "25");
    fireEvent.submit(field("Hours, this day"));
    expect(screen.getByText("A day has 24 hours.")).toBeTruthy();
    expect(server.numbers.requests).toEqual([]);
  });
});

describe("AC17.4, AC17.6: a target", () => {
  it("can be set, changed and removed", async () => {
    server.numbers.amounts[today] = { focus: 90 };
    await open();
    fireEvent.click(button("Set target: Focus"));
    expect(document.activeElement).toBe(field("Hours, target"));
    type("Hours, target", "2");
    fireEvent.click(button("Save target: Focus"));
    await screen.findByText("of 2 h");
    expect(document.activeElement).toBe(button("Target: Focus"));

    fireEvent.click(button("Target: Focus"));
    type("Hours, target", "1");
    fireEvent.click(button("Save target: Focus"));
    await screen.findByText("of 1 h");
    expect(within(card("Focus")).getByText("Target reached")).toBeTruthy();

    fireEvent.click(button("Target: Focus"));
    fireEvent.click(button("Remove target: Focus"));
    await screen.findByRole("button", { name: "Set target: Focus" });
    expect(screen.queryByText("Target reached")).toBeNull();
    expect(server.numbers.requests).toEqual([
      "focus target  120",
      "focus target  60",
      "focus target  ",
    ]);
  });

  it("says nothing about one that isn't reached", async () => {
    server.numbers.amounts[today] = { water: 7 };
    server.numbers.targets = { water: 8 };
    await open();
    expect(glasses()?.textContent).toBe("7 of 8 glasses");
    expect(
      within(card("Water")).queryByText(/reached|left|missed/i),
    ).toBeNull();
    fireEvent.click(button("Add a glass"));
    expect(within(card("Water")).getByText("Target reached")).toBeTruthy();
  });

  it("says what is wrong with it, and stays open", async () => {
    await open();
    fireEvent.click(button("Set target: Water"));
    type("Glasses, target", "0");
    fireEvent.click(button("Save target: Water"));
    expect(screen.getByText("Use 1 or more.")).toBeTruthy();
    expect(server.numbers.requests).toEqual([]);
  });

  it("AC17.9: says so when it can't be saved, and tries again", async () => {
    await open();
    server.numbers.down = true;
    setTarget("Water", "Glasses, target", "8");
    await screen.findByText("Couldn't save the target");
    // On a past day, whose card has no target to change
    server.numbers.down = false;
    fireEvent.click(button("Previous day"));
    await screen.findByText("Wednesday 23 December");
    fireEvent.click(
      await screen.findByRole("button", {
        name: /^Try again: .*target for water$/,
      }),
    );
    await waitFor(() => expect(server.numbers.targets).toEqual({ water: 8 }));
    await waitFor(() => expect(screen.queryByText(/^Couldn't/)).toBeNull());
  });

  it("AC17.9: says so on another page when it can't be saved", async () => {
    await open();
    server.numbers.hold = true;
    setTarget("Water", "Glasses, target", "8");
    await waitFor(() => expect(server.numbers.waiting).toHaveLength(1));
    fireEvent.click(screen.getByRole("link", { name: "Habits" }));
    server.numbers.down = true;
    server.numbers.letGo();
    await screen.findByText(/^Couldn't save a change in/);
  });

  it("leaves the focus where it is once it is saved", async () => {
    await open();
    server.numbers.hold = true;
    setTarget("Water", "Glasses, target", "8");
    expect(document.activeElement).toBe(button("Set target: Water"));
    await waitFor(() => expect(server.numbers.waiting).toHaveLength(1));
    type("Steps, this day", "82");
    server.numbers.letGo();
    await screen.findByText("of 8 glasses", { exact: false });
    await settle();
    expect(document.activeElement).toBe(field("Steps, this day"));
    expect(field("Steps, this day").value).toBe("82");
    expect(server.numbers.requests).toHaveLength(1);
  });

  it("shows on the new day when it is set just after midnight", async () => {
    await open();
    server.numbers.targetsFrom = "2026-12-25";
    server.startDay("2026-12-25");
    setTarget("Water", "Glasses, target", "8");
    await screen.findByText("Friday 25 December");
    await waitFor(() => expect(glasses()?.textContent).toBe("0 of 8 glasses"));
  });

  it("doesn't take the focus again when the page is opened again", async () => {
    await open();
    fireEvent.click(button("Set target: Water"));
    fireEvent.click(screen.getByRole("link", { name: "Habits" }));
    fireEvent.click(screen.getByRole("link", { name: "Overview" }));
    await settle();
    expect(document.activeElement).toBe(screen.getByRole("main"));
  });
});

describe("AC17.7: the month graph and the progress bar", () => {
  it("counts a target in the graph right away, and never in the bar", async () => {
    server.numbers.targets = { water: 1 };
    await open();
    await screen.findByText("24 December, 0 of 3 done");
    fireEvent.click(button("Add a glass"));
    await screen.findByText("24 December, 1 of 3 done");
    fireEvent.click(button("Take back a glass"));
    await screen.findByText("24 December, 0 of 3 done");
    fireEvent.click(button("Set target: Steps"));
    type("Steps, target", "10");
    fireEvent.click(button("Save target: Steps"));
    await screen.findByText("24 December, 0 of 4 done");
    expect(screen.getByRole("progressbar").getAttribute("aria-valuetext")).toBe(
      "0 of 2",
    );
  });

  it("follows a correction of a past day", async () => {
    server.numbers.targets = { water: 1 };
    await open();
    fireEvent.click(button("Previous day"));
    await screen.findByText("Wednesday 23 December");
    await waitFor(() => expect(glasses()?.textContent).toMatch(/^0/));
    fireEvent.click(button("Add a glass"));
    await screen.findByText("23 December, 1 of 2 done");
  });
});

describe("AC17.9: when something fails", () => {
  it("keeps the habits working while the numbers can't be loaded", async () => {
    server.numbers.down = true;
    render(<App />);
    await screen.findByText("Couldn't load water, steps and focus.");
    fireEvent.click(button("Add a glass"));
    expect(server.numbers.requests).toEqual([]);
    fireEvent.click(button("Stretch: done"));
    await waitFor(() => expect(server.habits[0]?.status).toBe("done"));
    server.numbers.down = false;
    fireEvent.click(button("Try again"));
    await waitFor(() => expect(glasses()?.textContent).toBe("0 glasses"));
    expect(
      screen.queryByText("Couldn't load water, steps and focus."),
    ).toBeNull();
  });

  it("says so on another day, and saves it for its own", async () => {
    await open();
    server.numbers.down = true;
    fireEvent.click(button("Add a glass"));
    fireEvent.click(button("Previous day"));
    const problem = "Couldn't save water for Thursday 24 December";
    await screen.findByText(problem);
    server.numbers.down = false;
    fireEvent.click(button(`Try again: ${problem}`));
    await waitFor(() => expect(screen.queryByText(problem)).toBeNull());
    expect(server.numbers.amounts).toEqual({ [today]: { water: 1 } });
    expect(server.numbers.requests.at(-1)).toBe(`water amounts ${today} 1`);
  });

  it("says so on another page, with the way back", async () => {
    await open();
    server.numbers.hold = true;
    fireEvent.click(button("Add a glass"));
    await waitFor(() => expect(server.numbers.waiting).toHaveLength(1));
    fireEvent.click(screen.getByRole("link", { name: "Habits" }));
    server.numbers.down = true;
    server.numbers.letGo();
    const alert = await screen.findByText(/^Couldn't save a change in/);
    fireEvent.click(within(alert).getByRole("link", { name: "Overview" }));
    await screen.findByText("Couldn't save");
    expect(screen.queryByText(/^Couldn't save a change in/)).toBeNull();
  });

  it("clears every message once a retry works", async () => {
    await open();
    server.numbers.down = true;
    fireEvent.click(button("Add a glass"));
    await screen.findByText("Couldn't save");
    server.numbers.down = false;
    fireEvent.click(button("Try again: Water"));
    await waitFor(() => expect(screen.queryByText(/^Couldn't/)).toBeNull());
  });

  it("lists what isn't saved while the card is empty, and adds nothing to it", async () => {
    await open();
    server.numbers.down = true;
    fireEvent.click(button("Add a glass"));
    await screen.findByText("Couldn't save");
    fireEvent.click(button("Previous day"));
    await screen.findByText("Wednesday 23 December");
    fireEvent.click(button("Today"));
    await screen.findByText("Thursday 24 December");
    await screen.findByText("Couldn't save water for Thursday 24 December");
    await screen.findByText("Couldn't load water, steps and focus.");
    server.numbers.requests = [];
    fireEvent.click(button("Add a glass"));
    await settle();
    expect(server.numbers.requests).toEqual([]);
  });

  it("notices later that a number was saved after all, also in the graph", async () => {
    server.numbers.targets = { water: 1 };
    await open();
    await screen.findByText("24 December, 0 of 3 done");
    server.numbers.loseAnswers = true;
    const { fetch } = server;
    vi.stubGlobal("fetch", (path: string, init?: RequestInit) =>
      path.startsWith("/api/numbers/") && !init?.method
        ? Promise.reject(new TypeError("connection lost"))
        : fetch(path, init),
    );
    fireEvent.click(button("Add a glass"));
    await screen.findByText("Couldn't save");
    vi.stubGlobal("fetch", fetch);
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
    await screen.findByText("24 December, 1 of 3 done");
    expect(screen.queryByText(/^Couldn't/)).toBeNull();
  });

  it("keeps showing the open day while another day's save fails again", async () => {
    server.numbers.amounts = { "2026-12-23": { water: 6 } };
    await open();
    const { fetch } = server;
    let tries = 0;
    vi.stubGlobal("fetch", (path: string, init?: RequestInit) => {
      if (!path.includes("/amounts/")) return fetch(path, init);
      tries++;
      return Promise.reject(new TypeError("no connection"));
    });
    fireEvent.click(button("Add a glass"));
    await screen.findByText("Couldn't save");
    fireEvent.click(button("Previous day"));
    await waitFor(() => expect(glasses()?.textContent).toBe("6 glasses"));
    fireEvent.click(button(/^Try again: Couldn't save water/));
    await screen.findByText("Couldn't save water for Thursday 24 December");
    expect(tries).toBe(2);
    expect(glasses()?.textContent).toBe("6 glasses");
  });

  it("ignores an answer for a day that isn't shown any more", async () => {
    server.numbers.amounts = {
      [today]: { water: 2 },
      "2026-12-23": { water: 6 },
    };
    const { fetch } = server;
    let answerLate = () => {};
    vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
      if (path === `/api/numbers/${today}`) {
        await new Promise<void>((resolve) => {
          answerLate = resolve;
        });
      }
      return fetch(path, init);
    });
    render(<App />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Previous day" }),
    );
    await screen.findByText("Wednesday 23 December");
    expect(glasses()).toBeUndefined();
    answerLate();
    await waitFor(() => expect(glasses()?.textContent).toBe("6 glasses"));
  });
});
