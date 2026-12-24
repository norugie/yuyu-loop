import { useState } from "react";
import { ProgressBar } from "@/components/progress-bar";
import { GoalCard } from "@/features/goals";
import {
  type Habit,
  HabitForm,
  HabitRow,
  type HabitStatus,
} from "@/features/habits";
import { ServerStatus } from "@/features/server-status";
import { ThemeSwitch } from "@/features/theme";
import { YuyuPanel } from "@/features/yuyu";
import {
  sampleDate,
  sampleGoal,
  sampleHabits,
  sampleLine,
} from "@/sample-data";

export function App() {
  const [habits, setHabits] = useState(sampleHabits);

  const update = (id: number, values: Partial<Habit>) =>
    setHabits((all) => all.map((h) => (h.id === id ? { ...h, ...values } : h)));

  const setStatus = (id: number, status: HabitStatus) =>
    update(id, { status, change: undefined });

  // Pretends to save, so the "saving" state can be seen.
  const retry = ({ id, change }: Habit) => {
    if (!change) return;
    update(id, { change: { ...change, state: "saving" } });
    setTimeout(() => setStatus(id, change.to), 1200);
  };

  const add = (name: string) =>
    setHabits((all) => [...all, { id: all.length + 1, name, status: "open" }]);

  // A skipped habit isn't due any more, so it doesn't count against the day.
  const due = habits.filter((h) => h.status !== "skipped").length;
  const done = habits.filter((h) => h.status === "done").length;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3 py-2">
        <p className="text-2xl font-bold">YuyuLoop</p>
        <ThemeSwitch />
      </header>

      <ServerStatus />

      <main className="mt-2 grid gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:grid-rows-[auto_1fr]">
        <div className="space-y-3 lg:col-start-2 lg:space-y-6">
          <YuyuPanel line={sampleLine(done, due - done)} />
          {due > 0 && (
            <ProgressBar label="Done today" value={done} max={due} dumpling />
          )}
        </div>

        <section
          aria-labelledby="today-title"
          className="lg:col-start-1 lg:row-span-2 lg:row-start-1"
        >
          <div className="flex flex-wrap items-center gap-x-3">
            <h1
              id="today-title"
              className="text-4xl font-bold tracking-tight sm:text-5xl"
            >
              Today's menu
            </h1>
            <span className="rounded-md bg-secondary px-2 text-base text-secondary-foreground">
              Sample
            </span>
          </div>
          <p className="mt-1 mb-3 sm:mb-5 text-muted-foreground">
            {sampleDate}
          </p>
          <ul>
            {habits.map((habit) => (
              <HabitRow
                key={habit.id}
                habit={habit}
                onChange={(status) => setStatus(habit.id, status)}
                onRetry={() => retry(habit)}
              />
            ))}
          </ul>
          <HabitForm onAdd={add} />
        </section>

        <div className="lg:col-start-2">
          <GoalCard goal={sampleGoal} />
        </div>
      </main>
    </div>
  );
}
