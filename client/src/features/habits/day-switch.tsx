import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef } from "react";
import { TemporaryButton } from "@/components/temporary-button";
import { Button } from "@/components/ui/button";
import { addDays } from "../../../../shared/weekdays";
import { dayLabel } from "./day-label";
import { isPast, type ReadyDay } from "./habit";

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

  // An unavailable arrow isn't `disabled`, because then it would lose the focus.
  return (
    <>
      <Button
        ref={back}
        variant="icon"
        aria-label="Previous day"
        aria-disabled={!canGoBack}
        className="-ml-3 aria-disabled:[&_svg]:opacity-40"
        onClick={() => canGoBack && onGo(addDays(from, -1))}
      >
        <ChevronLeft aria-hidden="true" />
      </Button>
      <Button
        variant="icon"
        aria-label="Next day"
        aria-disabled={!canGoForward}
        className="aria-disabled:[&_svg]:opacity-40"
        onClick={() => canGoForward && onGo(addDays(from, 1))}
      >
        <ChevronRight aria-hidden="true" />
      </Button>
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
