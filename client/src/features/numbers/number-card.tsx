import { Check, Minus, Plus } from "lucide-react";
import { useRef, useState } from "react";
import { TemporaryButton } from "@/components/temporary-button";
import { Button } from "@/components/ui/button";
import {
  type DayNumber,
  largest,
  type Measure,
} from "../../../../shared/numbers";
import { AmountForm } from "./amount-form";
import { inWords, names } from "./amounts";
import { TargetForm } from "./target-form";
import type { Unsaved } from "./use-numbers";

interface Props {
  kind: Measure;
  /** Nothing while it isn't loaded */
  saved: DayNumber | undefined;
  unsaved: Unsaved | undefined;
  /** On a past day, the target can't be changed: it counts from today on. */
  past: boolean;
  onAmount: (to: number) => void;
  onGlasses: (by: 1 | -1) => void;
  onTarget: (target: number | null) => Promise<boolean>;
}

/** One number of the day, with its target if it has one */
export function NumberCard({ kind, saved, unsaved, past, ...props }: Props) {
  const title = useRef<HTMLHeadingElement>(null);
  const targetButton = useRef<HTMLButtonElement>(null);
  const [targetOpen, setTargetOpen] = useState(false);
  const amount = saved && (unsaved?.to ?? saved.amount);
  const target = saved?.target ?? null;
  const reached = amount !== undefined && target !== null && amount >= target;
  const failed = unsaved?.state === "failed";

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
            <span className="sr-only">Target reached</span>
          </span>
        )}
        <span role="status" className="text-base text-muted-foreground">
          {unsaved?.state === "saving" && "Saving…"}
        </span>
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
          onAmount={props.onAmount}
          focusAfter={title}
        />
      )}
      {failed && (
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <p role="alert" className="text-base font-bold text-destructive">
            Couldn't save
          </p>
          <TemporaryButton
            focusAfter={title}
            variant="secondary"
            aria-label={`Try again: ${names[kind]}`}
            className="px-3"
            onClick={() => props.onAmount(unsaved.to)}
          >
            Try again
          </TemporaryButton>
        </div>
      )}
      {targetOpen && saved && !past && (
        <TargetForm
          kind={kind}
          target={target}
          onSave={props.onTarget}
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

/** One tap for each glass */
function Glasses({ amount, target, onStep }: GlassesProps) {
  return (
    <div className="flex min-h-11 items-center gap-2">
      <p role="status" className="mr-auto">
        {amount !== undefined && (
          <>
            <span className="text-2xl font-bold">{amount}</span>{" "}
            {target === null
              ? inWords("water", amount).replace(/^\d+ /, "")
              : `of ${inWords("water", target)}`}
          </>
        )}
      </p>
      <Button
        variant="icon"
        aria-label="Take back a glass"
        aria-disabled={!amount}
        onClick={() => onStep(-1)}
      >
        <Minus aria-hidden="true" />
      </Button>
      <Button
        aria-label="Add a glass"
        className="w-16 px-0"
        aria-disabled={amount === undefined || amount >= largest.water}
        onClick={() => onStep(1)}
      >
        <Plus aria-hidden="true" />
      </Button>
    </div>
  );
}
