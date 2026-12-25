import { useRef } from "react";
import { TemporaryButton } from "@/components/temporary-button";
import { formatDate } from "@/dates";
import { measures } from "../../../../shared/numbers";
import { names } from "./amounts";
import { NumberCard } from "./number-card";
import type { NumbersView } from "./use-numbers";

interface Props extends NumbersView {
  date: string;
  past: boolean;
}

/** Water, steps and focused time of one day */
export function NumberCards({ date, past, numbers, unsaved, ...props }: Props) {
  const section = useRef<HTMLElement>(null);
  // They have no card here, so they are listed on their own.
  const elsewhere = unsaved.filter(
    (change) => change.state === "failed" && (change.date !== date || !numbers),
  );
  return (
    <section
      ref={section}
      tabIndex={-1}
      aria-label="Numbers of the day"
      className="space-y-3 outline-none"
    >
      {elsewhere.map(({ kind, date: day, to }) => (
        <Problem
          key={`${kind} ${day}`}
          text={`Couldn't save ${names[kind].toLowerCase()} for ${formatDate(day, { weekday: "long", day: "numeric", month: "long" })}`}
          focusAfter={section}
          onRetry={() => props.setAmount(kind, day, to)}
        />
      ))}
      {props.failed && (
        <Problem
          text="Couldn't load these numbers"
          focusAfter={section}
          onRetry={props.reload}
        />
      )}
      <ul className="space-y-3">
        {measures.map((kind) => (
          <NumberCard
            // What is typed for one day never ends up on another.
            key={`${kind} ${date}`}
            kind={kind}
            saved={numbers?.[kind]}
            unsaved={unsaved.find(
              (change) => change.kind === kind && change.date === date,
            )}
            past={past}
            onAmount={(to) => props.setAmount(kind, date, to)}
            onGlasses={(by) => props.addGlasses(date, by)}
            onTarget={(target) => props.setTarget(kind, date, target)}
          />
        ))}
      </ul>
    </section>
  );
}

interface ProblemProps {
  text: string;
  focusAfter: React.RefObject<HTMLElement | null>;
  onRetry: () => void;
}

function Problem({ text, focusAfter, onRetry }: ProblemProps) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <p role="alert" className="text-base font-bold text-destructive">
        {text}
      </p>
      <TemporaryButton
        focusAfter={focusAfter}
        variant="secondary"
        aria-label={`Try again: ${text}`}
        className="px-3"
        onClick={onRetry}
      >
        Try again
      </TemporaryButton>
    </div>
  );
}
