import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { afterEach, describe, expect, it, vi } from "vitest";
import { chooseTheme, currentTheme, type Theme } from "./theme.ts";

const initScript = readFileSync(
  new URL("../../../public/theme-init.js", import.meta.url),
  "utf8",
);

function fakeStorage(saved?: string) {
  const items = new Map(saved === undefined ? [] : [["theme", saved]]);
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  };
}

/** Opens the page: a fresh document, then the script in its head. */
function openPage(
  storage?: ReturnType<typeof fakeStorage>,
  device: Theme = "light",
) {
  const dataset: Record<string, string> = {};
  const page = { document: { documentElement: { dataset } } };
  // Browsers throw as soon as blocked storage is touched, not when it's called.
  Object.defineProperty(page, "localStorage", {
    get() {
      if (!storage) throw new Error("storage is blocked");
      return storage;
    },
  });
  runInNewContext(initScript, page);
  vi.stubGlobal("document", page.document);
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === `(prefers-color-scheme: ${device})`,
  }));
  Object.defineProperty(globalThis, "localStorage", {
    ...Object.getOwnPropertyDescriptor(page, "localStorage"),
    configurable: true,
  });
  return dataset;
}

const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
afterEach(() => {
  vi.unstubAllGlobals();
  if (original) Object.defineProperty(globalThis, "localStorage", original);
  else Reflect.deleteProperty(globalThis, "localStorage");
});

describe("AC5.5: light and dark mode", () => {
  it.each(["light", "dark"] as const)(
    "starts in the device's mode: %s",
    (device) => {
      // No data-theme means the CSS uses the device's setting, also when it changes.
      expect(openPage(fakeStorage(), device)).toEqual({});
      expect(currentTheme()).toBe(device);
    },
  );

  it.each([
    ["light", "dark"],
    ["dark", "light"],
  ] as const)(
    "remembers %s for the next visit, on a %s device",
    (choice, device) => {
      const storage = fakeStorage();
      openPage(storage, device);
      chooseTheme(choice);
      expect(currentTheme()).toBe(choice);

      expect(openPage(storage, device)).toEqual({ theme: choice });
      expect(currentTheme()).toBe(choice);
    },
  );

  it.each(["purple", "", "device"])("ignores the saved value %j", (saved) => {
    expect(openPage(fakeStorage(saved), "dark")).toEqual({});
    expect(currentTheme()).toBe("dark");
  });

  it("still works when storage is blocked", () => {
    const dataset = openPage();
    expect(dataset).toEqual({});
    chooseTheme("dark");
    expect(dataset).toEqual({ theme: "dark" });
  });
});
