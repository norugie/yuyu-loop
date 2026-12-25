import { useRef } from "react";
import { TemporaryButton } from "@/components/temporary-button";
import { addDays } from "../../../../shared/weekdays";
import { dayLabel } from "./day-label";
import { isPast, type ReadyDay } from "./habit";
import { StepArrows } from "./step-arrows";

interface Props {
  day: ReadyDay;
  /** A date, or "today" */
  onGo: (to: string) => void;
}

/**
 * The date, with ways to go to another day. The arrows come first, so they stay
 * in place however long the date is, and can be clicked again and again.
 */
export function DaySwitch({ day, onGo }: Props) {
  const { date, today, firstDay, goingTo = date } = day;
  const back = useRef<HTMLButtonElement>(null);
  // Counts from the day that was asked for last, so quick clicks add up.
  const from = goingTo === "today" ? today : goingTo;
  const canGoBack = firstDay !== null && from > firstDay;
  const canGoForward = from < today;

  return (
    <>
      <StepArrows
        unit="day"
        back={back}
        onBack={canGoBack ? () => onGo(addDays(from, -1)) : undefined}
        onForward={canGoForward ? () => onGo(addDays(from, 1)) : undefined}
      />
      <p aria-live="polite" className="ml-1 leading-tight">
        {dayLabel(date, today)}
      </p>
      {isPast(day) && (
        <TemporaryButton
          focusAfter={back}
          variant="secondary"
          className="ml-auto px-3 sm:ml-3"
          onClick={() => onGo("today")}
        >
          Today
        </TemporaryButton>
      )}
    </>
  );
}
