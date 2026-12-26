import { Check, Minus, Plus } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  type DayNumber,
  largest,
  type Measure,
} from "../../../../shared/numbers";
import { AmountForm } from "./amount-form";
import { inWords, names } from "./amounts";
import { Problem } from "./problem";
import { TargetForm } from "./target-form";
import type { Change, Unsaved } from "./use-numbers";

interface Props {
  kind: Measure;
  /** Nothing while it isn't loaded */
  saved: DayNumber | undefined;
  /** Its amount, its target, both or none */
  unsaved: Unsaved[];
  /** On a past day, the target can't be changed: it counts from today on. */
  past: boolean;
  date: string;
  onSave: (change: Change) => void;
  onGlasses: (by: 1 | -1) => void;
}

const problems = {
  amount: (name: string) => ({ text: "Couldn't save", about: name }),
  target: (name: string) => ({
    text: "Couldn't save the target",
    about: `target for ${name.toLowerCase()}`,
  }),
};

/** One number of the day, with its target if it has one */
export function NumberCard({
  kind,
  date,
  saved,
  unsaved,
  past,
  ...props
}: Props) {
  const title = useRef<HTMLHeadingElement>(null);
  const targetButton = useRef<HTMLButtonElement>(null);
  const [targetOpen, setTargetOpen] = useState(false);
  const newest = unsaved.find((change) => change.what === "amount");
  const amount = saved && (newest?.to ?? saved.amount);
  const target = saved?.target ?? null;
  const reached = amount !== undefined && target !== null && amount >= target;

  return (
    <li className="rounded-2xl bg-card p-4 pt-2 text-card-foreground">
      <div className="flex min-h-11 items-center gap-2">
        {/* Takes focus only when a button goes away, so it needs no focus ring. */}
        <h2
          ref={title}
          tabIndex={-1}
          className="text-xl font-bold outline-none"
        >
          {names[kind]}
        </h2>
        {reached && (
          <span className="grid size-6 place-items-center rounded-md bg-highlight text-highlight-foreground">
            <Check aria-hidden="true" className="size-4" strokeWidth={3} />
          </span>
        )}
        {/* Not there while loading, so it is only read out when it changes. */}
        {saved && (
          <span role="status" className="sr-only">
            {reached && "Target reached"}
          </span>
        )}
        {unsaved.some(({ state }) => state === "saving") && (
          <span className="late text-base text-muted-foreground">Saving…</span>
        )}
        {saved && !past && (
          <Button
            ref={targetButton}
            variant="ghost"
            aria-label={`${target === null ? "Set target" : "Target"}: ${names[kind]}`}
            aria-expanded={targetOpen}
            className="-mr-3 ml-auto px-3 text-base"
            onClick={() => setTargetOpen(!targetOpen)}
          >
            {target === null ? "Set target" : "Target"}
          </Button>
        )}
      </div>
      {kind === "water" ? (
        <Glasses amount={amount} target={target} onStep={props.onGlasses} />
      ) : (
        <AmountForm
          kind={kind}
          amount={amount}
          unit={target === null ? "" : `of ${inWords(kind, target)}`}
          onAmount={(to) => props.onSave({ what: "amount", kind, date, to })}
          focusAfter={title}
        />
      )}
      {unsaved
        .filter(({ state }) => state === "failed")
        .map((change) => (
          <Problem
            key={change.what}
            {...problems[change.what](names[kind])}
            focusAfter={title}
            onRetry={() => props.onSave(change)}
          />
        ))}
      {targetOpen && saved && !past && (
        <TargetForm
          kind={kind}
          target={target}
          onSave={(to) => props.onSave({ what: "target", kind, to })}
          onClose={() => {
            setTargetOpen(false);
            targetButton.current?.focus();
          }}
        />
      )}
    </li>
  );
}

interface GlassesProps {
  amount: number | undefined;
  target: number | null;
  onStep: (by: 1 | -1) => void;
}

// Only after a moment, so a button doesn't blink while a day is loading.
const fades =
  "transition-colors aria-disabled:delay-300 [&_svg]:transition-opacity aria-disabled:[&_svg]:opacity-40 aria-disabled:[&_svg]:delay-300";

/** One tap for each glass */
function Glasses({ amount, target, onStep }: GlassesProps) {
  return (
    <div className="flex min-h-11 items-center gap-2">
      <div className="mr-auto">
        {amount !== undefined && (
          <p role="status">
            <span className="text-2xl font-bold">{amount}</span>{" "}
            {target === null
              ? inWords("water", amount).replace(/^\d+ /, "")
              : `of ${inWords("water", target)}`}
          </p>
        )}
      </div>
      <Button
        variant="icon"
        aria-label="Take back a glass"
        className={fades}
        aria-disabled={!amount}
        onClick={() => onStep(-1)}
      >
        <Minus aria-hidden="true" />
      </Button>
      <Button
        aria-label="Add a glass"
        className={`w-16 px-0 aria-disabled:bg-primary/40 ${fades}`}
        aria-disabled={amount === undefined || amount >= largest.water}
        onClick={() => onStep(1)}
      >
        <Plus aria-hidden="true" />
      </Button>
    </div>
  );
}
