import { Check, Minus } from "lucide-react";
import type { HabitStatus } from "../../../../shared/habits";

const styles: Record<HabitStatus, string> = {
  open: "border-input bg-card group-hover:border-ring",
  done: "border-highlight bg-highlight text-highlight-foreground",
  skipped: "border-secondary bg-secondary text-secondary-foreground",
};

/** A tick, a dash or an empty box, so it never depends on color alone */
export function StatusBox(props: { status: HabitStatus; className: string }) {
  const { status, className } = props;
  return (
    <span
      className={`grid place-items-center border-2 ${styles[status]} ${className}`}
    >
      {status === "done" && <Check aria-hidden="true" strokeWidth={3} />}
      {status === "skipped" && <Minus aria-hidden="true" strokeWidth={3} />}
    </span>
  );
}
