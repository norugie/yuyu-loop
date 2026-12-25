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
let server: ReturnType<typeof fakeServer>;
beforeEach(() => {
  server = fakeServer();
  vi.stubGlobal("fetch", server.fetch);
});
afterEach(async () => {
  cleanup();
  // What is still being loaded ends here, not at a real server.
  await new Promise((resolve) => setTimeout(resolve, 5));
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

function openAt(address: string) {
  window.history.replaceState(null, "", address);
  render(<App />);
}
const button = (name: string) => screen.getByRole("button", { name });
const findButton = (name: string) => screen.findByRole("button", { name });
const link = (name: string) => screen.getByRole("link", { name });
const heading = (name: string) => screen.findByRole("heading", { name });
const current = () =>
  screen
    .getAllByRole("link")
    .filter((l) => l.getAttribute("aria-current") === "page")
    .map((l) => l.textContent);
const nameField = () =>
  screen.getByRole<HTMLInputElement>("textbox", { name: "Habit name" });

describe("the pages", () => {
  it("AC16.1: opens each from the list of pages, and marks it", async () => {
    openAt("/");
    await heading("Today's menu");
    expect(current()).toEqual(["Overview"]);
    for (const name of ["Habits", "Goals", "Journal"]) {
      fireEvent.click(link(name));
      await heading(name);
      expect(current()).toEqual([name]);
      expect(screen.getAllByRole("heading")).toHaveLength(1);
      expect(document.activeElement).toBe(screen.getByRole("main"));
      expect(document.title).toBe(`${name} · YuyuLoop`);
    }
  });

  it.each([
    ["/", "Today's menu", "Overview"],
    ["/habits", "Habits", "Habits"],
    ["/habits/", "Habits", "Habits"],
    ["/goals?from=elsewhere", "Goals", "Goals"],
    ["/journal", "Journal", "Journal"],
  ])("AC16.2: %s opens directly", async (address, title, page) => {
    openAt(address);
    await heading(title);
    expect(current()).toEqual([page]);
    expect(document.title).toBe(`${page} · YuyuLoop`);
    expect(document.activeElement).toBe(document.body);
  });

  it("AC16.2: follows the back button", async () => {
    openAt("/");
    await heading("Today's menu");
    fireEvent.click(link("Habits"));
    expect(window.location.pathname).toBe("/habits");
    await heading("Habits");
    act(() => {
      window.history.replaceState(null, "", "/");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    await heading("Today's menu");
    expect(document.title).toBe("Overview · YuyuLoop");
  });

  it("AC16.2: leaves new tabs to the browser", async () => {
    openAt("/");
    await heading("Today's menu");
    const push = vi.spyOn(window.history, "pushState");
    // The page that is open already isn't added to the history again.
    fireEvent.click(link("Overview"));
    for (const how of [{ ctrlKey: true }, { shiftKey: true }, { button: 1 }]) {
      // True means that the browser still does what it does with a link.
      expect(fireEvent.click(link("Habits"), how)).toBe(true);
    }
    expect(link("Habits").getAttribute("href")).toBe("/habits");
    expect(push).not.toHaveBeenCalled();
    push.mockRestore();
  });

  it.each(["/nothing", "/habits/1", "/Habits"])(
    "AC16.3: says that %s doesn't exist, with a way back",
    async (address) => {
      openAt(address);
      await heading("There's no page here");
      expect(current()).toEqual([]);
      expect(document.title).toBe("Page not found · YuyuLoop");
      fireEvent.click(link("Go to the Overview"));
      await heading("Today's menu");
    },
  );

  it("AC16.8: shows only a line from Yuyu on Goals and Journal", async () => {
    openAt("/goals");
    await screen.findByText(/^A blank scroll/);
    fireEvent.click(link("Journal"));
    await screen.findByText(/^Dear diary/);
    expect(server.requests).toEqual([]);
  });
});

describe("the Habits page", () => {
  const cells = (name: string) => {
    const row = button(`Edit: ${name}`).closest("tr");
    return [...(row?.children ?? [])].slice(1, -1).map((c) => c.textContent);
  };
  const progress = (
    streak: number,
    longest: number,
    done = 0,
    counted = 0,
  ) => ({
    streak,
    longest,
    last30: counted ? { done, counted } : null,
  });

  it("AC16.4: shows every habit with its days and numbers, oldest first", async () => {
    server.habits = [
      { ...listed(4, "Read"), progress: progress(0, 3, 0, 5) },
      { ...listed(1, "Stretch"), progress: progress(6, 12, 26, 27) },
      { ...listed(5, "New"), progress: progress(0, 0) },
    ];
    server.notDue = [
      {
        ...listed(2, "Swim"),
        weekdays: [1, 5],
        progress: progress(1, 1, 1, 1),
      },
    ];
    openAt("/habits");
    await findButton("Edit: Stretch");
    const names = screen
      .getAllByRole("button", { name: /^Edit: / })
      .map((b) => b.getAttribute("aria-label"));
    expect(names).toEqual([
      "Edit: Stretch",
      "Edit: Swim",
      "Edit: Read",
      "Edit: New",
    ]);
    expect(cells("Stretch")).toEqual(["Every day", "6", "12", "96%"]);
    expect(cells("Swim")).toEqual(["Mo FrMonday, Friday", "1", "1", "100%"]);
    expect(cells("Read")).toEqual(["Every day", "–None yet", "3", "0%"]);
    const none = "–None yet";
    expect(cells("New")).toEqual(["Every day", none, none, none]);
    expect(server.requests).toEqual(["GET /api/today"]);
  });

  it("AC16.5: shows archived habits apart with their numbers, and restores", async () => {
    server.habits = [];
    server.archived = [
      { ...listed(3, "Draw"), progress: progress(1, 9, 3, 4) },
    ];
    openAt("/habits");
    const restore = await findButton("Restore: Draw");
    const row = restore.closest("tr")?.children ?? [];
    expect([...row].slice(1, -1).map((c) => c.textContent)).toEqual([
      "Every day",
      "9",
      "75%",
    ]);
    screen.getByRole("table", { name: "Archived" });
    expect(screen.queryByRole("table", { name: "Habits" })).toBeNull();
    fireEvent.click(restore);
    await findButton("Edit: Draw");
    expect(screen.queryByRole("table", { name: "Archived" })).toBeNull();
  });

  it("AC16.5: changes a habit with the same form, and adds one", async () => {
    openAt("/habits");
    server.habits = [
      { ...listed(1, "Stretch"), progress: progress(6, 12, 26, 27) },
    ];
    fireEvent.click(await findButton("Edit: Stretch"));
    const row = within(button("Edit: Stretch").closest("tbody") as HTMLElement);
    row.getByText("12 days");
    row.getByText("26 of 27");
    fireEvent.change(row.getByLabelText("Habit name"), {
      target: { value: "Stretch well" },
    });
    fireEvent.click(row.getByRole("button", { name: "Save" }));
    await findButton("Edit: Stretch well");
    expect(document.activeElement).toBe(button("Rename: Stretch well"));

    fireEvent.change(nameField(), { target: { value: "Draw" } });
    fireEvent.click(button("Add habit"));
    await findButton("Edit: Draw");
  });

  it("AC5.3: says when it can't be loaded, and tries again", async () => {
    server.down = true;
    openAt("/habits");
    await screen.findByText("Can't reach the server.");
    server.down = false;
    fireEvent.click(button("Try again"));
    await findButton("Edit: Stretch");
  });
});

describe("going to another page", () => {
  it("AC16.6: shows a change there, also one that is still being saved", async () => {
    openAt("/habits");
    await findButton("Edit: Stretch");
    fireEvent.click(link("Overview"));
    await findButton("Stretch: done");
    server.hold = true;
    fireEvent.click(button("Stretch: done"));
    fireEvent.click(link("Habits"));
    await heading("Habits");
    server.letGo();
    await waitFor(() =>
      expect(
        button("Edit: Stretch").closest("tr")?.children[2]?.textContent,
      ).toBe("1"),
    );
    expect(server.requests.slice(-3)).toEqual([
      "PUT /api/habits/1/check-ins/2026-12-24",
      "GET /api/today",
      "GET /api/today",
    ]);
  });

  it("AC1.12: keeps what is open and typed on each page", async () => {
    openAt("/");
    fireEvent.click(await findButton("Edit: Stretch"));
    const [edited] = screen.getAllByLabelText<HTMLInputElement>("Habit name");
    if (!edited) throw new Error("no form");
    fireEvent.change(edited, { target: { value: "Half typed" } });
    fireEvent.click(link("Habits"));
    await findButton("Edit: Stretch");
    fireEvent.change(nameField(), { target: { value: "Also half typed" } });
    fireEvent.click(link("Overview"));
    await heading("Today's menu");
    expect(edited.value).toBe("Half typed");
    fireEvent.click(link("Habits"));
    await heading("Habits");
    expect(nameField().value).toBe("Also half typed");
  });

  it.each(["link", "back button"])(
    "AC1.7: saves a name that is being typed when leaving by the %s",
    async (how) => {
      openAt("/");
      fireEvent.click(await findButton("Rename: Stretch"));
      const field = screen.getByLabelText("New name");
      fireEvent.change(field, { target: { value: "Stretch well" } });
      if (how === "link") {
        fireEvent.pointerDown(link("Habits"));
        link("Habits").focus();
        fireEvent.pointerUp(link("Habits"));
        fireEvent.click(link("Habits"));
      } else {
        act(() => {
          window.history.replaceState(null, "", "/habits");
          window.dispatchEvent(new PopStateEvent("popstate"));
        });
      }
      await findButton("Edit: Stretch well");
      expect(server.habits[0]?.name).toBe("Stretch well");
    },
  );

  it("AC16.6: a form that is still open never undoes a change made elsewhere", async () => {
    openAt("/");
    fireEvent.click(await findButton("Edit: Stretch"));
    const row = within(button("Edit: Stretch").closest("li") as HTMLElement);
    fireEvent.click(row.getByLabelText("Monday"));

    fireEvent.click(link("Habits"));
    fireEvent.click(await findButton("Rename: Stretch"));
    const field = screen.getByLabelText("New name");
    fireEvent.change(field, { target: { value: "Stretch daily" } });
    fireEvent.keyDown(field, { key: "Enter" });
    await findButton("Edit: Stretch daily");

    fireEvent.click(link("Overview"));
    await findButton("Edit: Stretch daily");
    // What wasn't touched follows, and what was stays.
    const name = row.getByLabelText<HTMLInputElement>("Habit name");
    expect(name.value).toBe("Stretch daily");
    expect(row.getByLabelText<HTMLInputElement>("Monday").checked).toBe(false);
    server.requests = [];
    fireEvent.click(row.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(server.habits.find(({ id }) => id === 1)?.weekdays).toEqual([
        0, 2, 3, 4, 5, 6,
      ]),
    );
    expect(server.requests.filter((r) => r.startsWith("PUT"))).toEqual([
      "PUT /api/habits/1/weekdays/2026-12-24",
    ]);
  });

  it("AC16.6: days changed elsewhere show in a form that is still open", async () => {
    openAt("/");
    fireEvent.click(await findButton("Edit: Stretch"));
    const row = within(button("Edit: Stretch").closest("li") as HTMLElement);
    for (const habit of server.habits) habit.weekdays = [1, 4];
    fireEvent.click(link("Goals"));
    fireEvent.click(link("Overview"));
    await waitFor(() =>
      expect(row.getByLabelText<HTMLInputElement>("Sunday").checked).toBe(
        false,
      ),
    );
    expect(row.getByLabelText<HTMLInputElement>("Monday").checked).toBe(true);
  });

  it("AC16.7: says when a change turns out not to be saved", async () => {
    openAt("/");
    await findButton("Stretch: done");
    server.hold = true;
    fireEvent.click(button("Stretch: done"));
    fireEvent.click(link("Goals"));
    server.down = true;
    server.letGo();
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("Couldn't save a change in Overview");
    server.down = false;
    fireEvent.click(within(alert).getByRole("link"));
    await findButton("Try again: Stretch");
    expect(screen.queryByText(/^Couldn't save a change/)).toBeNull();
  });

  it("loads only for the page that is open", async () => {
    openAt("/habits");
    await findButton("Edit: Stretch");
    fireEvent.click(link("Goals"));
    fireEvent(document, new Event("visibilitychange"));
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(server.requests).toEqual(["GET /api/today"]);
  });
});
