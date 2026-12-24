export type Theme = "light" | "dark";

export const deviceIsDark = "(prefers-color-scheme: dark)";

/**
 * The mode on screen: the choice made in the app, or else the device's.
 * public/theme-init.js restores a saved choice before this runs.
 */
export function currentTheme(): Theme {
  const { theme } = document.documentElement.dataset;
  if (theme === "light" || theme === "dark") return theme;
  return matchMedia(deviceIsDark).matches ? "dark" : "light";
}

/** Applies a choice and remembers it for the next visit (AC5.5). */
export function chooseTheme(choice: Theme): void {
  document.documentElement.dataset.theme = choice;
  try {
    localStorage.setItem("theme", choice);
  } catch {
    // Storage is blocked: the choice still works until the page is closed.
  }
}
