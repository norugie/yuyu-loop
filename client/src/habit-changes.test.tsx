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
beforeEach(() => {
  server = fakeServer();
  vi.stubGlobal("fetch", server.fetch);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

async function open() {
  render(<App />);
  await screen.findByRole("heading", { name: "Today's menu" });
  await waitFor(() => expect(screen.queryByText("Loading…")).toBeNull());
}
const button = (name: string) => screen.getByRole("button", { name });
const gone = (name: string) =>
  waitFor(() => expect(screen.queryByRole("button", { name })).toBeNull());
const box = (name: string) => button(`${name}: done`);
const field = () => screen.getByLabelText<HTMLTextAreaElement>("New name");
const noField = () =>
  waitFor(() => expect(screen.queryByLabelText("New name")).toBeNull());
const type = (value: string) =>
  fireEvent.change(field(), { target: { value } });
const press = (key: string, more = {}) =>
  fireEvent.keyDown(document.activeElement ?? document.body, { key, ...more });
const changes = () => server.requests.filter((r) => !r.startsWith("GET"));
const goTo = (page: string) =>
  fireEvent.click(screen.getByRole("link", { name: page }));
/** Opens the app on the Habits page. */
async function openHabits() {
  window.history.replaceState(null, "", "/habits");
  render(<App />);
  await screen.findByLabelText("Habit name");
}
/** Loses every answer to a change. The server still saves it. */
const loseAnswers = () =>
  vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
    const answer = await server.fetch(path, init);
    if (init?.method) throw new TypeError("connection lost");
    return answer;
  });

/** What a real click on another control does, one event at a time */
async function clickAway(target: HTMLElement, meanwhile = () => {}) {
  fireEvent.pointerDown(target);
  field().blur();
  target.focus();
  meanwhile();
  fireEvent.pointerUp(target);
  fireEvent.click(target);
  await new Promise((resolve) => setTimeout(resolve));
}

describe("AC1.7: renaming in place", () => {
  it("saves with Enter and gives the focus back to the name", async () => {
    await open();
    fireEvent.click(button("Rename: Stretch"));
    expect(field().value).toBe("Stretch");
    expect(document.activeElement).toBe(field());
    expect(field().selectionStart).toBe("Stretch".length);

    type("  Stretch  more ");
    server.hold = true;
    press("Enter");
    press("Enter");
    expect(field().readOnly).toBe(true);
    server.letGo();
    await screen.findByText("Stretch  more", { normalizer: (text) => text });
    expect(document.activeElement).toBe(
      screen.getByLabelText(/^Rename: Stretch/),
    );
    expect(changes()).toEqual(["PUT /api/habits/1/name"]);
    expect(server.habits[0]?.status).toBe("open");
  });

  it("keeps the old name with Esc", async () => {
    await open();
    fireEvent.click(button("Rename: Stretch"));
    type("Something else");
    press("Escape");
    expect(document.activeElement).toBe(button("Rename: Stretch"));
    screen.getByText("Stretch");
    expect(changes()).toEqual([]);
  });

  it("sends nothing when the name didn't change", async () => {
    await open();
    fireEvent.click(button("Rename: Stretch"));
    type(" Stretch ");
    press("Enter");
    expect(document.activeElement).toBe(button("Rename: Stretch"));
    expect(changes()).toEqual([]);
  });

  it("leaves Enter and Esc to someone who is composing a word", async () => {
    await open();
    fireEvent.click(button("Rename: Stretch"));
    type("ストレッチ");
    press("Enter", { isComposing: true });
    press("Escape", { isComposing: true });
    press("Enter", { keyCode: 229 });
    expect(field().value).toBe("ストレッチ");
    expect(changes()).toEqual([]);
  });

  it.each([
    [" ", "Give the habit a name first."],
    ["a".repeat(101), "Keep the name to 100 characters or fewer."],
  ])("explains a wrong name and keeps the text", async (name, message) => {
    await open();
    fireEvent.click(button("Rename: Stretch"));
    type(name);
    press("Enter");
    const row = within(field().closest("li") as HTMLElement);
    expect(row.getByRole("alert").textContent).toBe(message);
    expect(field().value).toBe(name);
    expect(field().getAttribute("aria-invalid")).toBe("true");
    type("Draw");
    expect(row.queryByRole("alert")).toBeNull();
    expect(changes()).toEqual([]);
  });

  it("turns pasted lines into one", async () => {
    await open();
    fireEvent.click(button("Rename: Stretch"));
    type("Stretch\r\nand read");
    expect(field().value).toBe("Stretch and read");
  });

  it("renames a done habit without changing its tick", async () => {
    server.habits = [listed(1, "Stretch", "done")];
    await open();
    fireEvent.click(button("Rename: Stretch"));
    type("Draw");
    press("Enter");
    await screen.findByRole("button", { name: "Rename: Draw" });
    expect(box("Draw").getAttribute("aria-pressed")).toBe("true");
  });

  it("saves when the field is left, without taking the focus back", async () => {
    await open();
    fireEvent.click(button("Rename: Stretch"));
    type("Draw");
    box("Read").focus();
    await screen.findByRole("button", { name: "Rename: Draw" });
    expect(document.activeElement).toBe(box("Read"));
  });

  it("restores the old name when a wrong one is left", async () => {
    await open();
    fireEvent.click(button("Rename: Stretch"));
    type("");
    box("Read").focus();
    await noField();
    expect(document.activeElement).toBe(box("Read"));
    button("Rename: Stretch");
    expect(changes()).toEqual([]);
  });

  it("keeps the field open when only the window loses the focus", async () => {
    await open();
    fireEvent.click(button("Rename: Stretch"));
    type("Draw");
    fireEvent.blur(field());
    expect(field().value).toBe("Draw");
    expect(changes()).toEqual([]);
  });

  it("lets a click on another control land first, then saves", async () => {
    await open();
    fireEvent.click(button("Rename: Stretch"));
    type("Draw");
    await clickAway(box("Stretch"), () => {
      expect(field().value).toBe("Draw");
      expect(changes()).toEqual([]);
    });
    await screen.findByRole("button", { name: "Rename: Draw" });
    await waitFor(() =>
      expect(box("Draw").getAttribute("aria-pressed")).toBe("true"),
    );
    expect(changes()).toEqual([
      "PUT /api/habits/1/check-ins/2026-12-24",
      "PUT /api/habits/1/name",
    ]);
  });

  it("goes on to another name with one click", async () => {
    await open();
    fireEvent.click(button("Rename: Stretch"));
    type("Draw");
    await clickAway(button("Rename: Read"));
    await screen.findByRole("button", { name: "Rename: Draw" });
    expect(field().value).toBe("Read");
    expect(document.activeElement).toBe(field());
  });

  it("AC5.3: says so when saving fails, and tries the same name again", async () => {
    await open();
    server.down = true;
    fireEvent.click(button("Rename: Stretch"));
    type("Draw");
    press("Enter");
    const again = await screen.findByLabelText("Try again to change Stretch");
    screen.getByText("Couldn't save");
    expect(field().value).toBe("Draw");
    expect(server.habits[0]?.name).toBe("Stretch");

    server.down = false;
    again.focus();
    fireEvent.click(again);
    await screen.findByRole("button", { name: "Rename: Draw" });
    expect(screen.queryByText("Couldn't save")).toBeNull();
    expect(document.activeElement).toBe(button("Rename: Draw"));
  });

  it("trusts the list when only the answer got lost", async () => {
    await open();
    loseAnswers();
    fireEvent.click(button("Rename: Stretch"));
    type("Draw");
    press("Enter");
    await screen.findByRole("button", { name: "Rename: Draw" });
    expect(screen.queryByText("Couldn't save")).toBeNull();
  });

  it("shows the new name when only the list can't be loaded", async () => {
    await open();
    vi.stubGlobal("fetch", async (path: string, init?: RequestInit) =>
      path === "/api/today"
        ? new Response("", { status: 500 })
        : server.fetch(path, init),
    );
    fireEvent.click(button("Rename: Stretch"));
    type("Draw");
    press("Enter");
    await screen.findByRole("button", { name: "Rename: Draw" });
    await screen.findByText("Something went wrong on the server.");
  });
});

/** Opens the form of a habit, and gives what is in it. */
function edit(name: string) {
  fireEvent.click(button(`Edit: ${name}`));
  const row = within(
    button(`Edit: ${name}`).closest("li, tbody") as HTMLElement,
  );
  return {
    ...row,
    name: () => row.getByLabelText<HTMLInputElement>("Habit name"),
    day: (day: string) => row.getByLabelText<HTMLInputElement>(day),
    save: () => fireEvent.click(row.getByRole("button", { name: "Save" })),
    archive: () => row.getByRole("button", { name: "Archive" }),
  };
}

describe("the form of a habit", () => {
  it("AC1.8: saves what was changed in it, and closes", async () => {
    await open();
    const form = edit("Stretch");
    expect(button("Edit: Stretch").getAttribute("aria-expanded")).toBe("true");
    fireEvent.change(form.name(), { target: { value: "Draw" } });
    form.name().focus();
    form.save();
    await screen.findByRole("button", { name: "Rename: Draw" });
    expect(form.queryByLabelText("Habit name")).toBeNull();
    expect(document.activeElement).toBe(button("Rename: Draw"));

    const again = edit("Draw");
    fireEvent.click(again.day("Monday"));
    again.save();
    await waitFor(() => expect(again.queryByLabelText("Monday")).toBeNull());
    expect(server.habits.find((h) => h.name === "Draw")?.weekdays).toEqual([
      0, 2, 3, 4, 5, 6,
    ]);
    // The rest can have changed on another page.
    expect(changes()).toEqual([
      "PUT /api/habits/1/name",
      "PUT /api/habits/1/weekdays/2026-12-24",
    ]);
  });

  it("keeps the days it shows, also when the page didn't know the saved ones", async () => {
    await open();
    vi.stubGlobal("fetch", async (path: string, init?: RequestInit) =>
      path === "/api/today"
        ? new Response("", { status: 500 })
        : server.fetch(path, init),
    );
    const form = edit("Stretch");
    fireEvent.click(form.day("Monday"));
    form.save();
    await waitFor(() => expect(form.queryByLabelText("Monday")).toBeNull());
    const again = edit("Stretch");
    expect(again.day("Monday").checked).toBe(false);
    fireEvent.click(again.day("Monday"));
    again.save();
    await waitFor(() => expect(again.queryByLabelText("Monday")).toBeNull());
    expect(server.habits.find((h) => h.id === 1)?.weekdays).toHaveLength(7);
  });

  it("doesn't call it a failure when Save is pressed while archiving", async () => {
    await open();
    const form = edit("Stretch");
    server.hold = true;
    fireEvent.click(form.archive());
    form.save();
    await new Promise((resolve) => setTimeout(resolve));
    expect(screen.queryByText(/^Couldn't save/)).toBeNull();
    server.letGo();
    await gone("Stretch: done");
    expect(changes()).toEqual(["PUT /api/habits/1/archived/2026-12-24"]);
  });

  it("stays open when Esc belongs to composing a word, also in Safari", async () => {
    await open();
    const form = edit("Stretch");
    form.name().focus();
    press("Escape", { isComposing: true });
    press("Escape", { keyCode: 229 });
    form.name();
  });

  it("takes a habit off the list when it isn't due any more, and back", async () => {
    await open();
    const form = edit("Stretch");
    fireEvent.click(form.day("Thursday"));
    form.name().focus();
    form.save();
    await gone("Stretch: done");
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { level: 1 }),
    );

    goTo("Habits");
    await screen.findByRole("button", { name: "Edit: Stretch" });
    const row = within(button("Edit: Stretch").closest("tr") as HTMLElement);
    expect(row.getAllByText("Su Mo Tu We Fr Sa")).not.toEqual([]);

    const back = edit("Stretch");
    fireEvent.click(back.day("Thursday"));
    back.name().focus();
    back.save();
    await waitFor(() => expect(row.getAllByText("Every day")).not.toEqual([]));
    expect(document.activeElement).toBe(button("Rename: Stretch"));
    goTo("Overview");
    await screen.findByRole("button", { name: "Stretch: done" });
  });

  it("AC1.3: explains what is wrong, and sends nothing", async () => {
    await open();
    server.habits = [listed(1, "Stretch")];
    const form = edit("Stretch");
    fireEvent.change(form.name(), { target: { value: "" } });
    form.save();
    expect(form.getByRole("alert").textContent).toBe(
      "Give the habit a name first.",
    );
    fireEvent.change(form.name(), { target: { value: "Draw" } });
    for (const day of form.getAllByRole("checkbox")) fireEvent.click(day);
    form.save();
    expect(form.getByRole("alert").textContent).toBe("Pick at least one day.");
    expect(changes()).toEqual([]);
  });

  it("closes with Esc or its button, and keeps nothing", async () => {
    await open();
    const form = edit("Stretch");
    fireEvent.change(form.name(), { target: { value: "Draw" } });
    form.name().focus();
    press("Escape");
    expect(form.queryByLabelText("Habit name")).toBeNull();
    expect(document.activeElement).toBe(button("Edit: Stretch"));
    expect(edit("Stretch").name().value).toBe("Stretch");
    fireEvent.click(button("Edit: Stretch"));
    expect(form.queryByLabelText("Habit name")).toBeNull();
    expect(changes()).toEqual([]);
  });

  it("takes over a name that is being typed", async () => {
    await open();
    fireEvent.click(button("Rename: Stretch"));
    type("Draw");
    await clickAway(button("Edit: Stretch"));
    await noField();
    const row = within(box("Stretch").closest("li") as HTMLElement);
    expect(row.getByLabelText<HTMLInputElement>("Habit name").value).toBe(
      "Draw",
    );
    expect(changes()).toEqual([]);
  });

  it("AC5.3: keeps what was filled in when saving fails, and can be sent again", async () => {
    await open();
    const form = edit("Stretch");
    fireEvent.change(form.name(), { target: { value: "Draw" } });
    fireEvent.click(form.day("Monday"));
    server.down = true;
    form.save();
    await form.findByText("Couldn't save. Try again.");
    expect(form.name().value).toBe("Draw");
    expect(form.day("Monday").checked).toBe(false);
    server.down = false;
    form.save();
    await screen.findByRole("button", { name: "Rename: Draw" });
    expect(server.habits.at(-1)?.weekdays).toEqual([0, 2, 3, 4, 5, 6]);
  });

  it("AC1.11: counts from the new day when the page still shows the old one", async () => {
    await open();
    const form = edit("Stretch");
    server.startDay("2026-12-25");
    fireEvent.click(form.day("Monday"));
    form.save();
    await screen.findByText("Friday 25 December");
    await waitFor(() => expect(form.queryByLabelText("Monday")).toBeNull());
    expect(changes().filter((change) => change.includes("weekdays"))).toEqual([
      "PUT /api/habits/1/weekdays/2026-12-24",
      "PUT /api/habits/1/weekdays/2026-12-25",
    ]);
    expect(server.habits.find((h) => h.id === 1)?.weekdays).toHaveLength(6);
  });
});

describe("archiving", () => {
  it("AC1.5, AC1.6: takes a habit off the list, and back", async () => {
    server.habits = [listed(1, "Stretch")];
    await open();
    const archive = edit("Stretch").archive();
    archive.focus();
    fireEvent.click(archive);
    await gone("Stretch: done");
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { level: 1 }),
    );
    expect(screen.queryByRole("progressbar")).toBeNull();

    goTo("Habits");
    await screen.findByRole("button", { name: "Restore: Stretch" });
    expect(screen.queryByRole("button", { name: "Edit: Stretch" })).toBeNull();
    button("Restore: Stretch").focus();
    fireEvent.click(button("Restore: Stretch"));
    await screen.findByRole("button", { name: "Edit: Stretch" });
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { name: "Habits" }),
    );
    goTo("Overview");
    await screen.findByRole("button", { name: "Stretch: done" });
    expect(changes()).toEqual([
      "PUT /api/habits/1/archived/2026-12-24",
      "PUT /api/habits/1/archived/2026-12-24",
    ]);
  });

  it("AC5.3: says so when it fails, and tries again", async () => {
    await open();
    const { archive } = edit("Stretch");
    server.down = true;
    fireEvent.click(archive());
    const again = await screen.findByLabelText("Try again to change Stretch");
    box("Stretch");
    server.down = false;
    fireEvent.click(again);
    await gone("Stretch: done");
    goTo("Habits");
    await screen.findByRole("button", { name: "Restore: Stretch" });
  });

  it("AC1.11: archives a habit that isn't due any more after midnight", async () => {
    server.habits = [{ ...listed(1, "Stretch"), weekdays: [4] }];
    await open();
    const { archive } = edit("Stretch");
    server.startDay("2026-12-25");
    server.habits = [];
    server.notDue = [{ ...listed(1, "Stretch"), weekdays: [4] }];
    fireEvent.click(archive());
    await gone("Stretch: done");
    goTo("Habits");
    await screen.findByRole("button", { name: "Restore: Stretch" });
  });

  it("saves a name that is still being typed when the habit is restored", async () => {
    server.archived = [listed(3, "Draw")];
    await openHabits();
    fireEvent.click(button("Rename: Draw"));
    type("Paint");
    await clickAway(button("Restore: Draw"));
    await screen.findByRole("button", { name: "Edit: Paint" });
  });

  it("renames an archived habit", async () => {
    server.archived = [listed(3, "Draw")];
    await openHabits();
    fireEvent.click(button("Rename: Draw"));
    type("Paint");
    press("Enter");
    await screen.findByRole("button", { name: "Restore: Paint" });
  });
});

describe("AC1.10: a habit for other days", () => {
  it("isn't on today's list, but is on the Habits page", async () => {
    await open();
    const [first] = screen.getAllByLabelText("Thursday");
    if (first) fireEvent.click(first);
    const name = screen.getByLabelText("Habit name");
    fireEvent.change(name, { target: { value: "Draw" } });
    fireEvent.click(button("Add habit"));
    await screen.findByText("First up on Friday.");
    expect(screen.queryByRole("button", { name: "Edit: Draw" })).toBeNull();
    goTo("Habits");
    await screen.findByRole("button", { name: "Edit: Draw" });
  });

  it("is noticed when every answer got lost", async () => {
    await open();
    loseAnswers();
    fireEvent.click(screen.getByLabelText("Thursday"));
    const name = screen.getByLabelText<HTMLInputElement>("Habit name");
    fireEvent.change(name, { target: { value: "Draw" } });
    fireEvent.click(button("Add habit"));
    await waitFor(() => expect(name.value).toBe(""));
    screen.getByText("First up on Friday.");
    const menu = within(screen.getByRole("region", { name: /menu$/ }));
    expect(menu.getByRole("alert").textContent).toBe("");
    goTo("Habits");
    await screen.findByRole("button", { name: "Edit: Draw" });
  });

  it("adds a habit again after the one that seemed to fail was renamed", async () => {
    await open();
    const lost = async (path: string, init?: RequestInit) => {
      await server.fetch(path, init);
      throw new TypeError("connection lost");
    };
    const name = screen.getByLabelText<HTMLInputElement>("Habit name");
    const add = () => {
      fireEvent.change(name, { target: { value: "Draw" } });
      fireEvent.click(button("Add habit"));
    };
    vi.stubGlobal("fetch", lost);
    add();
    await screen.findByText("Couldn't save. Try again.");
    vi.stubGlobal("fetch", server.fetch);
    fireEvent(document, new Event("visibilitychange"));
    fireEvent.click(
      await screen.findByRole("button", { name: "Rename: Draw" }),
    );
    type("Paint");
    press("Enter");
    await screen.findByRole("button", { name: "Rename: Paint" });

    add();
    await screen.findByRole("button", { name: "Rename: Draw" });
    button("Rename: Paint");
  });
});
