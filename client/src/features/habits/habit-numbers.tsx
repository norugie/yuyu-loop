import type { ReactNode } from "react";
import type { HabitProgress } from "../../../../shared/habits";
import { dayCount } from "./day-label";

/** Shows nothing for a number that there isn't yet. */
export function HabitNumbers({ longest, last30 }: HabitProgress) {
  if (!longest && !last30) return null;
  return (
    <dl className="flex flex-wrap gap-x-10 gap-y-2 pb-3">
      {longest > 0 && (
        <Figure name="Longest streak">{dayCount(longest)}</Figure>
      )}
      {last30 && (
        <Figure name="Last 30 days">
          {last30.done} of {last30.counted}
        </Figure>
      )}
    </dl>
  );
}

function Figure({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-base text-muted-foreground">{name}</dt>
      <dd className="text-xl font-bold">{children}</dd>
    </div>
  );
}
