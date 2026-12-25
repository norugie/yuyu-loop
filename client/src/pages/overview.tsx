import { useRef } from "react";
import { ProgressBar } from "@/components/progress-bar";
import {
  DaySwitch,
  type DayView,
  dayTitle,
  HabitLists,
  isPast,
} from "@/features/habits";
import { MonthCard } from "@/features/month";
import { NumberCards, type NumbersView } from "@/features/numbers";
import { ServerStatus } from "@/features/server-status";
import { YuyuPanel } from "@/features/yuyu";

interface Props extends DayView {
  numbers: NumbersView;
}

export function Overview({ day, reload, goTo, numbers, ...changes }: Props) {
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
    <div className="grid gap-x-12 gap-y-6 xl:grid-cols-[minmax(0,1fr)_24rem] xl:grid-rows-[auto_auto_1fr]">
      <div className="space-y-3 xl:col-start-2 xl:space-y-6">
        <YuyuPanel about={ready && !past ? progress : undefined} />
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
        className="xl:col-start-1 xl:row-span-3 xl:row-start-1"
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
        {ready && <HabitLists day={day} title={title} {...changes} />}
      </section>

      {/* On a phone, the habits are on the first screen, then what there is to
          fill in, and last what is only for looking at. */}
      {ready && (
        <>
          <div className="max-w-96 xl:col-start-2 xl:row-start-3">
            <NumberCards {...numbers} date={day.date} past={isPast(day)} />
          </div>
          <div className="max-w-96 xl:col-start-2 xl:row-start-2">
            <MonthCard
              date={day.date}
              today={day.today}
              loads={day.loads + numbers.saves}
            />
          </div>
        </>
      )}
    </div>
  );
}
