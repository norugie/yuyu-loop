import { useRef } from "react";
import { formatDate } from "@/dates";
import { measures } from "../../../../shared/numbers";
import { names } from "./amounts";
import { NumberCard } from "./number-card";
import { Problem } from "./problem";
import type { NumbersView, Unsaved } from "./use-numbers";

interface Props extends NumbersView {
  date: string;
  past: boolean;
}

/** Water, steps and focused time of one day */
export function NumberCards({ date, past, numbers, unsaved, ...props }: Props) {
  const section = useRef<HTMLElement>(null);
  const hasCard = (change: Unsaved) =>
    numbers && (change.what === "target" ? !past : change.date === date);
  const elsewhere = unsaved.filter(
    (change) => change.state === "failed" && !hasCard(change),
  );
  return (
    <section
      ref={section}
      tabIndex={-1}
      aria-label="Numbers of the day"
      className="space-y-3 outline-none"
    >
      {elsewhere.map((change) => (
        <Problem
          key={unsavedText(change)}
          text={unsavedText(change)}
          about={unsavedText(change)}
          focusAfter={section}
          onRetry={() => props.save(change)}
        />
      ))}
      {props.failed && (
        <Problem
          text="Couldn't load these numbers"
          about="Couldn't load these numbers"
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
            unsaved={unsaved.filter(
              (change) => change.kind === kind && hasCard(change),
            )}
            past={past}
            date={date}
            onSave={props.save}
            onGlasses={(by) => props.addGlasses(date, by)}
          />
        ))}
      </ul>
    </section>
  );
}

function unsavedText(change: Unsaved): string {
  const name = names[change.kind].toLowerCase();
  if (change.what === "target") return `Couldn't save the target for ${name}`;
  const day = formatDate(change.date, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  return `Couldn't save ${name} for ${day}`;
}
