export const themeChoices = ["light", "dark", "device"] as const;
export type ThemeChoice = (typeof themeChoices)[number];

/** The choice in use. public/theme-init.js restores a saved one before this runs. */
export function currentTheme(): ThemeChoice {
  const { theme } = document.documentElement.dataset;
  return theme === "light" || theme === "dark" ? theme : "device";
}

/** Applies a choice and remembers it for the next visit (AC5.5). */
export function chooseTheme(choice: ThemeChoice): void {
  const { dataset } = document.documentElement;
  if (choice === "device") delete dataset.theme;
  else dataset.theme = choice;

  try {
    if (choice === "device") localStorage.removeItem("theme");
    else localStorage.setItem("theme", choice);
  } catch {
    // Storage is blocked: the choice still works until the page is closed.
  }
}
