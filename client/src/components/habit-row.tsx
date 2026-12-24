import { Check, Minus } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { HabitStatus, SampleHabit } from "@/sample-data";

interface Props {
  habit: SampleHabit;
  onChange: (status: HabitStatus) => void;
  onRetry: () => void;
}

const statusText: Record<HabitStatus, string> = {
  open: "",
  done: "Done.",
  skipped: "Skipped.",
  saving: "Saving…",
  failed: "Couldn't save.",
};

export function HabitRow({ habit, onChange, onRetry }: Props) {
  const { name, detail, status } = habit;
  const done = status === "done";
  const saving = status === "saving";

  // One button that changes its label, so it keeps the keyboard focus.
  const action = {
    open: { label: "Skip", run: () => onChange("skipped") },
    done: { label: "Undo", run: () => onChange("open") },
    skipped: { label: "Undo", run: () => onChange("open") },
    saving: { label: "Saving", run: () => {} },
    failed: { label: "Try again", run: onRetry },
  }[status];

  return (
    <li className="flex items-start gap-2 border-t py-3 sm:gap-3">
      <button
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
              : status === "skipped"
                ? "border-secondary bg-secondary text-secondary-foreground"
                : "border-input bg-card group-hover:border-ring"
          }`}
        >
          {done && <Check aria-hidden="true" strokeWidth={3} />}
          {status === "skipped" && <Minus aria-hidden="true" strokeWidth={3} />}
        </span>
      </button>

      <div className="min-w-0 flex-1 pt-2">
        <p className="text-xl leading-snug font-medium wrap-anywhere">
          <span className={done ? "brushed" : ""}>{name}</span>
        </p>
        <p className="mt-0.5 text-base text-muted-foreground">
          {status !== "open" && (
            <strong
              className={
                status === "failed" ? "text-destructive" : "text-foreground"
              }
            >
              {statusText[status]}{" "}
            </strong>
          )}
          {detail}
        </p>
      </div>

      <Button
        variant={status === "failed" ? "secondary" : "ghost"}
        aria-label={`${action.label}: ${name}`}
        aria-disabled={saving}
        className="px-3"
        onClick={action.run}
      >
        {action.label}
      </Button>
    </li>
  );
}
