import { useRef } from "react";
import { ProgressBar } from "@/components/progress-bar";
import { dayLabel, HabitForm, HabitRow, useToday } from "@/features/habits";
import { ServerStatus } from "@/features/server-status";
import { ThemeSwitch } from "@/features/theme";
import { YuyuPanel } from "@/features/yuyu";

export function App() {
  const { today, reload, add, setStatus } = useToday();
  const title = useRef<HTMLHeadingElement>(null);
  const ready = today.state === "ready";

  const retry = async () => {
    // The button that was used is gone, so keep the keyboard's place on the page.
    if (await reload()) title.current?.focus();
  };

  const habits = ready ? today.habits : [];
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
          <YuyuPanel progress={ready ? progress : undefined} />
          {progress.due > 0 && (
            <ProgressBar
              label="Done today"
              value={progress.done}
              max={progress.due}
            />
          )}
        </div>

        <section
          aria-labelledby="today-title"
          className="lg:col-start-1 lg:row-start-1"
        >
          {/* Takes focus only from the code above, so it needs no focus ring. */}
          <h1
            ref={title}
            id="today-title"
            tabIndex={-1}
            className="text-4xl font-bold tracking-tight outline-none sm:text-5xl"
          >
            Today's menu
          </h1>
          {today.state === "failed" ? (
            <ServerStatus onRetry={retry} />
          ) : (
            <p className="mt-1 mb-3 text-muted-foreground sm:mb-5">
              {ready ? dayLabel(today.date) : "Loading…"}
            </p>
          )}
          {ready && (
            <>
              {habits.length > 0 && (
                <ul>
                  {habits.map((habit) => (
                    <HabitRow
                      key={habit.id}
                      habit={habit}
                      onChange={(to) => setStatus(habit.id, today.date, to)}
                    />
                  ))}
                </ul>
              )}
              <HabitForm onAdd={add} />
            </>
          )}
        </section>
      </main>
    </div>
  );
}
