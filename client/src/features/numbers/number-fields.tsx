import { Input } from "@/components/ui/input";
import type { Measure } from "../../../../shared/numbers";

const parts: Record<Measure, { label: string; unit?: string }[]> = {
  water: [{ label: "Glasses" }],
  steps: [{ label: "Steps" }],
  focus: [
    { label: "Hours", unit: "h" },
    { label: "Minutes", unit: "min" },
  ],
};

interface Props {
  kind: Measure;
  /** For screen readers, after the name of each field */
  about: string;
  values: string[];
  invalid: boolean;
  describedBy: string;
  readOnly?: boolean;
  onType: (values: string[]) => void;
}

/** One field, or two for a time. So "1.5" or "90" can't be misread. */
export function NumberFields({ kind, values, onType, ...props }: Props) {
  return parts[kind].map(({ label, unit }, i) => (
    <span key={label} className="flex items-center gap-1.5">
      <Input
        aria-label={`${label}, ${props.about}`}
        aria-invalid={props.invalid}
        aria-describedby={props.describedBy}
        // Not type="number", which hides what was typed when it isn't valid.
        inputMode="numeric"
        autoComplete="off"
        readOnly={props.readOnly}
        value={values[i] ?? ""}
        onFocus={(event) => event.target.select()}
        onChange={(event) => onType(values.with(i, event.target.value))}
        className={kind === "steps" ? "w-24" : "w-14 text-center"}
      />
      {unit && <span aria-hidden="true">{unit}</span>}
    </span>
  ));
}
