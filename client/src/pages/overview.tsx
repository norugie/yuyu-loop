import { useRef } from "react";
import { ProgressBar } from "@/components/progress-bar";
import {
  DaySwitch,
  type DayView,
  dayTitle,
  HabitLists,
  isPast,
  type ReadyDay,
} from "@/features/habits";
import { MonthCard, useMonth } from "@/features/month";
import { NumberCards, type NumbersView } from "@/features/numbers";
import { ServerStatus } from "@/features/server-status";
import { YuyuPanel } from "@/features/yuyu";

interface Props extends DayView {
  numbers: NumbersView;
}

export function Overview({ day, retry, goTo, numbers, ...changes }: Props) {
  const title = useRef<HTMLHeadingElement>(null);
  const ready = day.state === "ready";

  const month = useMonth(
    ready ? day.date.slice(0, 7) : undefined,
    ready ? day.loads : 0,
  );
  const missing =
    day.state === "ready" && !day.outdated
      ? missingParts(numbers.failed, month.days === "failed")
      : undefined;
  const retryAll = async () => {
    await retry();
    await numbers.retry();
  };

  return (
    <>
      <div className="grid gap-x-6 gap-y-6 md:max-xl:grid-cols-2 xl:gap-x-12 xl:grid-cols-[minmax(0,1fr)_24rem] xl:grid-rows-[auto_auto_1fr]">
        <div className="space-y-3 md:max-xl:col-span-2 xl:col-start-2 xl:space-y-6">
          <YuyuAndProgress day={ready ? day : undefined} />
        </div>

        <section
          aria-labelledby="day-title"
          className="md:max-xl:col-span-2 xl:col-start-1 xl:row-span-3 xl:row-start-1"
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
          {day.state === "failed" ? (
            <ServerStatus onRetry={retryAll} focusAfter={title} />
          ) : (
            <div className="mb-2 flex min-h-11 items-center text-muted-foreground sm:mb-4">
              {ready ? (
                <DaySwitch day={day} onGo={goTo} />
              ) : (
                <p className="late">Loading…</p>
              )}
            </div>
          )}
          {ready && <HabitLists day={day} title={title} {...changes} />}
        </section>

        {/* On a phone, the habits are on the first screen, then what there is to
          fill in, and last what is only for looking at. */}
        {ready && (
          <>
            <div className="max-md:max-w-96 xl:col-start-2 xl:row-start-3">
              <NumberCards {...numbers} date={day.date} past={isPast(day)} />
            </div>
            <div className="max-md:max-w-96 xl:col-start-2 xl:row-start-2">
              <MonthCard date={day.date} today={day.today} days={month.days} />
            </div>
          </>
        )}
      </div>
      {/* The only message about it, however many parts of the page it stops */}
      {ready && (day.outdated || missing) && (
        <ServerStatus
          floating
          missing={missing}
          loading={!day.outdated && (numbers.loading || month.loading)}
          onRetry={retryAll}
          focusAfter={title}
        />
      )}
    </>
  );
}

function YuyuAndProgress({ day }: { day: ReadyDay | undefined }) {
  const past = day !== undefined && isPast(day);
  const habits = day?.habits ?? [];
  const done = habits.filter(({ status }) => status === "done").length;
  // A skipped habit isn't due any more, so it doesn't count against the day.
  const due = habits.filter(({ status }) => status !== "skipped").length;
  return (
    <>
      <YuyuPanel about={day && !past ? { done, due } : undefined} />
      {/* Keeps its space, so nothing below it on a phone ever moves. */}
      <div className="min-h-11">
        {due > 0 && (
          <ProgressBar
            label={past ? "Done that day" : "Done today"}
            value={done}
            max={due}
          />
        )}
      </div>
    </>
  );
}

/** In words, what the page has to do without */
function missingParts(numbers: boolean, month: boolean): string | undefined {
  if (numbers && month) return "water, steps, focus and the month";
  if (numbers) return "water, steps and focus";
  return month ? "the month" : undefined;
}
