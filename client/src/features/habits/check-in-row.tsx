import { Check, Minus } from "lucide-react";
import { useRef } from "react";
import { RetryButton } from "@/components/retry-button";
import type { HabitStatus } from "../../../../shared/habits";
import type { Habit, NewStatus } from "./habit";
import { HabitRow, type RowActions } from "./habit-row";

interface Props extends RowActions {
  habit: Habit;
  onStatus: (to: NewStatus) => void;
}

const boxStyle: Record<HabitStatus, string> = {
  open: "border-input bg-card group-hover:border-ring",
  done: "border-highlight bg-highlight text-highlight-foreground",
  skipped: "border-secondary bg-secondary text-secondary-foreground",
};

/** A habit on today's list, with the box that ticks it off */
export function CheckInRow({ habit, onStatus, ...actions }: Props) {
  const { name, status, change } = habit;
  const box = useRef<HTMLButtonElement>(null);
  const done = status === "done";
  const skipped = status === "skipped";
  const saving = change?.state === "saving";
  const failed = change?.state === "failed";

  return (
    <HabitRow
      habit={habit}
      {...actions}
      nameStyle={done ? "brushed" : ""}
      fieldStyle={done ? "px-[0.3em]" : ""}
      lead={
        <button
          ref={box}
          type="button"
          aria-label={`${name}: done`}
          aria-pressed={done}
          aria-disabled={saving}
          onClick={() => !saving && onStatus(done ? "open" : "done")}
          className="group grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg aria-disabled:cursor-default"
        >
          <span
            className={`grid size-8 place-items-center rounded-md border-2 ${boxStyle[status]}`}
          >
            {done && <Check aria-hidden="true" strokeWidth={3} />}
            {skipped && <Minus aria-hidden="true" strokeWidth={3} />}
          </span>
        </button>
      }
      note={
        <>
          {/* The box shows these two with an icon */}
          {done && <span className="sr-only">Done. </span>}
          {skipped && <span className="sr-only">Skipped. </span>}
          {/* While renaming, "Saving…" would add a line and move the rows below. */}
          <span
            role="status"
            className={`inline-block text-base ${
              failed
                ? "font-bold text-destructive"
                : "text-muted-foreground in-data-renaming:sr-only"
            }`}
          >
            {failed && "Couldn't save"}
            {saving && "Saving…"}
          </span>
        </>
      }
      action={
        failed && (
          <RetryButton
            focusAfter={box}
            variant="secondary"
            aria-label={`Try again: ${name}`}
            className="px-3"
            onClick={() => onStatus(change.to)}
          />
        )
      }
    />
  );
}
