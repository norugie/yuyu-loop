import { ProgressBar } from "@/components/progress-bar";
import type { sampleGoal } from "@/sample-data";

export function GoalCard({ goal }: { goal: typeof sampleGoal }) {
  const { title, current, target, unit, targetDate, habits } = goal;
  const progress = `${current} of ${target} ${unit}`;
  return (
    <section
      aria-labelledby="goal-title"
      className="rounded-xl border bg-card p-5 text-card-foreground"
    >
      <h2 id="goal-title" className="text-xl font-bold">
        {title}
      </h2>
      <p className="mt-3 mb-2 flex flex-wrap justify-between gap-x-4">
        <strong>{progress}</strong>
        <span className="text-muted-foreground">by {targetDate}</span>
      </p>
      <ProgressBar label={title} value={current} max={target} text={progress} />
      <p className="mt-4 text-base text-muted-foreground">
        Linked habit: {habits.join(", ")}
      </p>
    </section>
  );
}
