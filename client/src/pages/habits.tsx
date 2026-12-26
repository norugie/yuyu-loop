import { useRef } from "react";
import { AllHabits, type DayView } from "@/features/habits";
import { ServerStatus } from "@/features/server-status";

type Props = Pick<DayView, "day" | "retry" | "add" | "change">;

export function Habits({ day, retry, ...actions }: Props) {
  const title = useRef<HTMLHeadingElement>(null);
  const ready = day.state === "ready";
  return (
    <div className="max-w-4xl">
      <h1
        ref={title}
        tabIndex={-1}
        className="mb-4 text-4xl font-bold tracking-tight outline-none sm:text-5xl"
      >
        Habits
      </h1>
      {day.state === "loading" && <p className="late">Loading…</p>}
      {day.state === "failed" && (
        <ServerStatus onRetry={retry} focusAfter={title} />
      )}
      {ready && <AllHabits day={day} title={title} {...actions} />}
      {ready && day.outdated && (
        <ServerStatus floating onRetry={retry} focusAfter={title} />
      )}
    </div>
  );
}
