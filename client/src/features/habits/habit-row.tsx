import { Check, Minus } from "lucide-react";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
import type { Habit, HabitStatus } from "./habit";

interface Props {
  habit: Habit;
  onChange: (status: HabitStatus) => void;
  onRetry: () => void;
}

export function HabitRow({ habit, onChange, onRetry }: Props) {
  const { name, progress, status, change } = habit;
  const box = useRef<HTMLButtonElement>(null);
  const done = status === "done";
  const skipped = status === "skipped";
  const saving = change?.state === "saving";
  const failed = change?.state === "failed";

  const retry = () => {
    // "Try again" disappears while saving, so the box takes the focus over.
    box.current?.focus();
    onRetry();
  };

  // A done or saving habit has no second button: the box undoes "done".
  const savedAction = {
    open: { label: "Skip", run: () => onChange("skipped") },
    skipped: { label: "Undo", run: () => onChange("open") },
    done: null,
  }[status];
  const retryAction = failed ? { label: "Try again", run: retry } : null;
  const action = change ? retryAction : savedAction;

  return (
    <li className="flex items-start gap-2 border-t py-3 sm:gap-3">
      <button
        ref={box}
        type="button"
        aria-label={`${name}: done`}
        aria-pressed={done}
        aria-disabled={saving}
        onClick={() => !saving && onChange(done ? "open" : "done")}
        className="group grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg aria-disabled:cursor-default"
      >
        <span
          className={`grid size-8 place-items-center rounded-md border-2 ${
            done
              ? "border-highlight bg-highlight text-highlight-foreground"
              : skipped
                ? "border-secondary bg-secondary text-secondary-foreground"
                : "border-input bg-card group-hover:border-ring"
          }`}
        >
          {done && <Check aria-hidden="true" strokeWidth={3} />}
          {skipped && <Minus aria-hidden="true" strokeWidth={3} />}
        </span>
      </button>

      <p className="min-w-0 flex-1 pt-2 leading-snug wrap-anywhere">
        <span className={`mr-1.5 text-xl font-medium ${done ? "brushed" : ""}`}>
          {name}
        </span>{" "}
        {/* The box shows these two with an icon */}
        {done && <span className="sr-only">Done. </span>}
        {skipped && <span className="sr-only">Skipped. </span>}
        <span
          role="status"
          className={`inline-block text-base ${
            failed ? "font-bold text-destructive" : "text-muted-foreground"
          }`}
        >
          {failed && "Couldn't save"}
          {saving && "Saving…"}
        </span>
        {progress && !failed && !saving && (
          <span className="inline-block text-base text-muted-foreground">
            {progress.short}
            <span className="sr-only"> {progress.rest}</span>
          </span>
        )}
      </p>

      {action && (
        <Button
          variant={failed ? "secondary" : "ghost"}
          aria-label={`${action.label}: ${name}`}
          className="px-3"
          onClick={action.run}
        >
          {action.label}
        </Button>
      )}
    </li>
  );
}
