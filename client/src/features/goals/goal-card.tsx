import { ProgressBar } from "@/components/progress-bar";

export interface Goal {
  title: string;
  current: number;
  target: number;
  targetDate: string;
}

export function GoalCard({ goal }: { goal: Goal }) {
  const { title, current, target, targetDate } = goal;
  return (
    <section
      aria-labelledby="goal-title"
      className="rounded-xl border bg-card p-5 text-card-foreground"
    >
      <h2 id="goal-title" className="mb-2 text-xl font-bold">
        {title}
      </h2>
      <ProgressBar label={title} value={current} max={target} />
      <p className="mt-2 text-base text-muted-foreground">
        <span className="sr-only">Target date: </span>
        {targetDate}
      </p>
    </section>
  );
}
