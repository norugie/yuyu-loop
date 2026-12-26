import { Check, Minus } from "lucide-react";
import { useRef } from "react";
import { TemporaryButton } from "@/components/temporary-button";
import type { HabitStatus } from "../../../../shared/habits";
import { dayCount } from "./day-label";
import type { Habit } from "./habit";
import { HabitRow } from "./habit-row";
import type { RowActions } from "./use-habit-edit";

interface Props extends RowActions {
  habit: Habit;
  /** On a past day, the habit itself can't be changed. */
  readOnly: boolean;
  onStatus: (to: HabitStatus) => void;
}

const boxStyle: Record<HabitStatus, string> = {
  open: "border-input bg-card group-hover:border-ring",
  done: "border-highlight bg-highlight text-highlight-foreground",
  skipped: "border-secondary bg-secondary text-secondary-foreground",
};

/** The button at the end of the row. The box is enough for a done habit. */
const buttons: Record<
  HabitStatus,
  { label: string; to: HabitStatus } | undefined
> = {
  open: { label: "Skip", to: "skipped" },
  skipped: { label: "Undo", to: "open" },
  done: undefined,
};

/** A habit on the list of a day, with the box that ticks it off */
export function CheckInRow({ habit, onStatus, ...actions }: Props) {
  const { name, status, progress, change } = habit;
  const box = useRef<HTMLButtonElement>(null);
  const done = status === "done";
  const skipped = status === "skipped";
  const saving = change?.state === "saving";
  const failed = change?.state === "failed";
  // One button at a time, so there is room for the name on a phone.
  const button = failed
    ? { label: "Try again", to: change.to }
    : buttons[status];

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
      afterName={
        !!progress?.streak && (
          <span className="mr-1.5 whitespace-nowrap text-base leading-7 text-muted-foreground">
            {dayCount(progress.streak)}
            <span className="sr-only"> in a row. </span>
          </span>
        )
      }
      note={
        <>
          {/* The box shows these two with an icon */}
          {done && <span className="sr-only">Done. </span>}
          {skipped && <span className="sr-only">Skipped. </span>}
          {/* In the space under the name, so the rows below stay in place */}
          <span
            role="status"
            className={`absolute top-full left-0 -mt-2 text-base leading-none whitespace-nowrap ${
              failed
                ? "font-bold text-destructive"
                : "text-muted-foreground in-data-renaming:sr-only"
            }`}
          >
            {failed && "Couldn't save"}
            {saving && <span className="late">Saving…</span>}
          </span>
        </>
      }
      action={
        button && (
          <TemporaryButton
            focusAfter={box}
            variant={failed ? "secondary" : "ghost"}
            aria-label={`${button.label}: ${name}`}
            aria-disabled={saving}
            className="px-3"
            onClick={() => !saving && onStatus(button.to)}
          >
            {button.label}
          </TemporaryButton>
        )
      }
    />
  );
}
