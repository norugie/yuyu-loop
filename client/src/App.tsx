import {
  Activity,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useDay } from "@/features/habits";
import { PageLink, PageList, pages, usePage } from "@/features/navigation";
import { useNumbers } from "@/features/numbers";
import { ThemeSwitch } from "@/features/theme";
import { EmptyPage } from "@/pages/empty-page";
import { Habits } from "@/pages/habits";
import { NotFound } from "@/pages/not-found";
import { Overview } from "@/pages/overview";
import { useQueue } from "@/use-queue";

export function App() {
  const page = usePage();
  // One queue, so a page that opens waits for what another is still saving.
  const inTurn = useQueue();
  const overview = useDay(inTurn, page === "overview");
  const habits = useDay(inTurn, page === "habits");
  const { day } = overview;
  const numbers = useNumbers({
    date: day.state === "ready" ? day.date : undefined,
    loads: day.state === "ready" ? day.loads : 0,
    open: page === "overview",
    onSaved: overview.reload,
  });
  const main = useRef<HTMLElement>(null);
  const name = page ? pages[page].name : "Page not found";

  const shownPage = useRef(page);
  useLayoutEffect(() => {
    document.title = `${name} · YuyuLoop`;
    if (shownPage.current === page) return;
    shownPage.current = page;
    // Scrolling is for the browser, which knows the place to go back to.
    main.current?.focus({ preventScroll: true });
  }, [page, name]);

  return (
    <div className="flex min-h-dvh flex-col lg:grid lg:grid-cols-[13rem_minmax(0,1fr)]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-30 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:font-medium focus:text-primary-foreground"
      >
        Skip to content
      </a>
      <div className="contents lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:gap-4 lg:border-r lg:px-3 lg:py-4">
        <header className="flex items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-0 lg:py-0 lg:pl-3">
          <p className="text-2xl font-bold">YuyuLoop</p>
          <ThemeSwitch />
        </header>
        <PageList current={page} />
      </div>

      {/* Takes focus only when the page changes, so it needs no focus ring. */}
      <main
        ref={main}
        id="main"
        tabIndex={-1}
        aria-label={name}
        className="w-full max-w-6xl flex-1 px-4 pt-2 pb-10 outline-none sm:px-6 lg:pt-4"
      >
        {(overview.failedUnseen || numbers.failedUnseen) && (
          <FailedOn page="overview" />
        )}
        {habits.failedUnseen && <FailedOn page="habits" />}
        <KeptPage open={page === "overview"}>
          <Overview {...overview} numbers={numbers} />
        </KeptPage>
        <KeptPage open={page === "habits"}>
          <Habits {...habits} />
        </KeptPage>
        {page === "goals" && <EmptyPage name="Goals" about="goals" />}
        {page === "journal" && <EmptyPage name="Journal" about="journal" />}
        {!page && <NotFound />}
      </main>
    </div>
  );
}

/** Stays in memory once it was opened, with everything that is typed in it. */
function KeptPage({ open, children }: { open: boolean; children: ReactNode }) {
  const [opened, setOpened] = useState(open);
  if (open && !opened) setOpened(true);
  return (
    opened && <Activity mode={open ? "visible" : "hidden"}>{children}</Activity>
  );
}

function FailedOn({ page }: { page: "overview" | "habits" }) {
  return (
    <p role="alert" className="mb-4 font-medium text-destructive">
      Couldn't save a change in{" "}
      <PageLink to={page} className="font-bold underline underline-offset-4">
        {pages[page].name}
      </PageLink>
    </p>
  );
}
