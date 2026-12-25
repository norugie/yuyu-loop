import { useRef } from "react";
import { ProgressBar } from "@/components/progress-bar";
import {
  DaySwitch,
  dayTitle,
  HabitLists,
  isPast,
  useDay,
} from "@/features/habits";
import { ServerStatus } from "@/features/server-status";
import { ThemeSwitch } from "@/features/theme";
import { YuyuPanel } from "@/features/yuyu";

export function App() {
  const { day, reload, goTo, ...changes } = useDay();
  const title = useRef<HTMLHeadingElement>(null);
  const ready = day.state === "ready";
  const past = ready && isPast(day);

  const habits = ready ? day.habits : [];
  const progress = {
    done: habits.filter((h) => h.status === "done").length,
    // A skipped habit isn't due any more, so it doesn't count against the day.
    due: habits.filter((h) => h.status !== "skipped").length,
  };

  return (
    <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3 py-2">
        <p className="text-2xl font-bold">YuyuLoop</p>
        <ThemeSwitch />
      </header>

      <main className="mt-2 grid gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="space-y-3 lg:col-start-2 lg:space-y-6">
          <YuyuPanel progress={ready && !past ? progress : undefined} />
          {ready && day.firstDay && (
            // Keeps its space, so the arrows below it on a phone don't move.
            <div className="min-h-11">
              {progress.due > 0 && (
                <ProgressBar
                  label={past ? "Done that day" : "Done today"}
                  value={progress.done}
                  max={progress.due}
                />
              )}
            </div>
          )}
        </div>

        <section
          aria-labelledby="day-title"
          className="lg:col-start-1 lg:row-start-1"
        >
          {/* Takes focus only when what had it goes away, so it needs no focus ring. */}
          <h1
            ref={title}
            id="day-title"
            tabIndex={-1}
            className="text-4xl font-bold tracking-tight outline-none sm:text-5xl"
          >
            {ready ? dayTitle(day.date, day.today) : "Today's menu"}
          </h1>
          {day.state !== "failed" && (
            <div className="mb-2 flex min-h-11 items-center text-muted-foreground sm:mb-4">
              {ready ? <DaySwitch day={day} onGo={goTo} /> : "Loading…"}
            </div>
          )}
          {(day.state === "failed" || (ready && day.outdated)) && (
            <ServerStatus onRetry={reload} focusAfter={title} />
          )}
          {ready && (
            <HabitLists day={day} title={title} onGo={goTo} {...changes} />
          )}
        </section>
      </main>
    </div>
  );
}
