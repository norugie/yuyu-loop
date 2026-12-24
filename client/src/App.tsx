import { useState } from "react";
import { GoalCard } from "@/components/goal-card";
import { HabitForm } from "@/components/habit-form";
import { HabitRow } from "@/components/habit-row";
import { ProgressBar } from "@/components/progress-bar";
import { ServerStatus } from "@/components/server-status";
import { ThemeSwitch } from "@/components/theme-switch";
import { YuyuPanel } from "@/components/yuyu-panel";
import {
  type HabitStatus,
  sampleDate,
  sampleGoal,
  sampleHabits,
  sampleLine,
} from "@/sample-data";

export function App() {
  const [habits, setHabits] = useState(sampleHabits);

  const setStatus = (id: number, status: HabitStatus) =>
    setHabits((all) => all.map((h) => (h.id === id ? { ...h, status } : h)));

  // Pretends to save, so the "saving" state can be seen.
  const retry = (id: number) => {
    setStatus(id, "saving");
    setTimeout(() => setStatus(id, "done"), 1200);
  };

  const add = (name: string) =>
    setHabits((all) => [
      ...all,
      { id: all.length + 1, name, detail: "Every day", status: "open" },
    ]);

  // A skipped habit isn't due any more, so it doesn't count against the day.
  const due = habits.filter((h) => h.status !== "skipped").length;
  const done = habits.filter((h) => h.status === "done").length;
  const progress = due > 0 ? `${done} of ${due} done` : "Nothing due";

  return (
    <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3 py-4">
        <p className="text-2xl font-bold">YuyuLoop</p>
        <ThemeSwitch />
      </header>

      <p className="rounded-lg bg-secondary px-4 py-2 text-base text-secondary-foreground">
        <strong>Sample page.</strong> The habits are made up, and nothing you
        change here is saved.
      </p>

      <main className="mt-6 grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_21rem] lg:grid-rows-[auto_1fr]">
        <div className="space-y-6 lg:col-start-2">
          <YuyuPanel line={sampleLine(done, due - done)} />
          <section aria-labelledby="progress-title">
            <h2 id="progress-title" className="flex justify-between gap-4">
              <span className="font-bold">Today so far</span>
              <span>{progress}</span>
            </h2>
            {due > 0 && (
              <ProgressBar
                label="Today so far"
                value={done}
                max={due}
                text={progress}
                dumpling
              />
            )}
          </section>
        </div>

        <section
          aria-labelledby="today-title"
          className="lg:col-start-1 lg:row-span-2 lg:row-start-1"
        >
          <h1
            id="today-title"
            className="text-4xl font-bold tracking-tight sm:text-5xl"
          >
            Today's menu
          </h1>
          <p className="mt-1 mb-5 text-muted-foreground">{sampleDate}</p>
          <ul>
            {habits.map((habit) => (
              <HabitRow
                key={habit.id}
                habit={habit}
                onChange={(status) => setStatus(habit.id, status)}
                onRetry={() => retry(habit.id)}
              />
            ))}
          </ul>
          <HabitForm onAdd={add} />
        </section>

        <div className="lg:col-start-2">
          <GoalCard goal={sampleGoal} />
        </div>
      </main>

      <footer className="mt-10 border-t pt-3">
        <ServerStatus />
      </footer>
    </div>
  );
}
