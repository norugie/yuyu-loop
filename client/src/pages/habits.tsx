import { useRef } from "react";
import { AllHabits, type DayView } from "@/features/habits";
import { ServerStatus } from "@/features/server-status";

interface Props extends Pick<DayView, "day" | "reload" | "add" | "change"> {
  /** Shows a day on the Overview */
  onOpenDay: (date: string) => void;
}

export function Habits({ day, reload, ...actions }: Props) {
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
      {day.state === "loading" && "Loading…"}
      {(day.state === "failed" || (ready && day.outdated)) && (
        <ServerStatus onRetry={reload} focusAfter={title} />
      )}
      {ready && <AllHabits day={day} title={title} {...actions} />}
    </div>
  );
}
