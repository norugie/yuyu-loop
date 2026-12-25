import { type ReactNode, useEffect, useRef, useState } from "react";
import { TemporaryButton } from "@/components/temporary-button";
import type { MonthAnswer, SavedHabit } from "../../../../shared/habits";
import { addMonths } from "../../../../shared/weekdays";
import { fetchMonth } from "./api";
import { dayCount, monthLabel } from "./day-label";
import { MonthGrid } from "./month-grid";
import { StepArrows } from "./step-arrows";

interface Props {
  habit: SavedHabit;
  today: string;
  /** Loads the month again when this changes */
  loads: number;
  onGo: (date: string) => void;
}

/** What one habit's days were, a month at a time, and its numbers up to today */
export function HabitHistory({ habit, today, loads, onGo }: Props) {
  const thisMonth = today.slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  /** The last one that arrived. Its numbers are the same for every month. */
  const [answer, setAnswer] = useState<MonthAnswer>();
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  const back = useRef<HTMLButtonElement>(null);

  // `loads` and `tries` only say when to load again.
  useEffect(() => {
    let current = true;
    fetchMonth(habit.id, month).then(
      (loaded) => {
        // Answers can arrive in another order than they were asked for.
        if (!current) return;
        setAnswer(loaded);
        setFailed(false);
      },
      () => current && setFailed(true),
    );
    return () => {
      current = false;
    };
  }, [habit.id, month, loads, tries]);

  const shown = answer?.month === month ? answer : undefined;
  const states = new Map(shown?.days.map(({ date, state }) => [date, state]));
  const numbers = failed ? undefined : answer?.progress;
  const canGoBack = answer && month > answer.firstDay.slice(0, 7);
  const step = (months: number) => () => {
    setFailed(false);
    setMonth(addMonths(month, months));
  };

  return (
    <section
      aria-label={`History: ${habit.name}`}
      className="flex flex-col gap-x-10 gap-y-3 sm:flex-row"
    >
      <dl className="flex min-h-14 gap-x-10 gap-y-4 sm:order-last sm:flex-col sm:pt-2">
        {!!numbers?.longest && (
          <Figure name="Longest streak">{dayCount(numbers.longest)}</Figure>
        )}
        {numbers?.last30 && (
          <Figure name="Last 30 days">
            {numbers.last30.done} of {numbers.last30.counted}
          </Figure>
        )}
      </dl>
      <div className="sm:w-88">
        <div className="flex min-h-11 items-center text-muted-foreground">
          <StepArrows
            unit="month"
            back={back}
            onBack={canGoBack ? step(-1) : undefined}
            onForward={month < thisMonth ? step(1) : undefined}
          />
          <p aria-live="polite" className="ml-1">
            {monthLabel(month)}
          </p>
        </div>
        {/* As high as six weeks, so nothing below it moves */}
        <div className="min-h-91">
          {failed ? (
            <div className="flex flex-wrap items-center gap-x-2">
              <p role="alert" className="font-medium text-destructive">
                Couldn't load this month
              </p>
              <TemporaryButton
                focusAfter={back}
                variant="ghost"
                onClick={() => {
                  setFailed(false);
                  setTries(tries + 1);
                }}
              >
                Try again
              </TemporaryButton>
            </div>
          ) : (
            <MonthGrid
              month={month}
              today={today}
              states={states}
              onGo={onGo}
              focusAfter={back}
            />
          )}
        </div>
      </div>
    </section>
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
