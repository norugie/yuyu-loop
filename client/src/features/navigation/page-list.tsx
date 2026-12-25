import {
  House,
  ListChecks,
  type LucideIcon,
  NotebookPen,
  Target,
} from "lucide-react";
import { type Page, pageNames, pages } from "./address";
import { PageLink } from "./page-link";

const icons: Record<Page, LucideIcon> = {
  overview: House,
  habits: ListChecks,
  goals: Target,
  journal: NotebookPen,
};

/**
 * The links to all pages: a column in the sidebar, or a bar at the bottom of a
 * small screen. There it stays in view but has its own space at the end of the
 * page, so it never covers the last thing on it.
 */
export function PageList({ current }: { current: Page | undefined }) {
  return (
    <nav
      aria-label="Pages"
      className="sticky bottom-0 z-20 order-last border-t bg-background pb-[env(safe-area-inset-bottom)] lg:static lg:order-none lg:border-t-0"
    >
      <ul className="flex gap-1 p-1 lg:flex-col lg:p-0">
        {pageNames.map((page) => {
          const Icon = icons[page];
          return (
            <li key={page} className="flex-1">
              <PageLink
                to={page}
                aria-current={page === current ? "page" : undefined}
                className="group flex min-h-13 flex-col items-center justify-center rounded-lg text-base leading-tight hover:bg-secondary hover:text-secondary-foreground aria-[current]:bg-secondary aria-[current]:font-bold aria-[current]:text-secondary-foreground lg:min-h-11 lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-lg"
              >
                <Icon
                  aria-hidden="true"
                  className="size-5 group-aria-[current]:stroke-3"
                />
                {pages[page].name}
              </PageLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
