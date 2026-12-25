import { useSyncExternalStore } from "react";

/** The pages, with their addresses */
export const pages = {
  overview: { path: "/", name: "Overview" },
  habits: { path: "/habits", name: "Habits" },
  goals: { path: "/goals", name: "Goals" },
  journal: { path: "/journal", name: "Journal" },
} as const;
export type Page = keyof typeof pages;
export const pageNames = Object.keys(pages) as Page[];

// The browser says when the back button is used, but not when we go somewhere.
const moved = "yuyuloop:moved";

function subscribe(listener: () => void) {
  window.addEventListener("popstate", listener);
  window.addEventListener(moved, listener);
  return () => {
    window.removeEventListener("popstate", listener);
    window.removeEventListener(moved, listener);
  };
}

/** The page of the address, or nothing when there is none */
function currentPage(): Page | undefined {
  const path = window.location.pathname.replace(/(?<=.)\/+$/, "");
  return pageNames.find((page) => pages[page].path === path);
}
export const usePage = () => useSyncExternalStore(subscribe, currentPage);

/** Goes to a page without loading the app again. */
export function goToPage(page: Page) {
  if (page !== currentPage()) {
    window.history.pushState(null, "", pages[page].path);
    window.dispatchEvent(new Event(moved));
  }
  window.scrollTo(0, 0);
}
