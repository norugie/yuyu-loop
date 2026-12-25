import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { type Measure, targetChange } from "../../../../shared/numbers";
import { fromFields, names, toFields } from "./amounts";
import { NumberFields } from "./number-fields";

interface Props {
  kind: Measure;
  target: number | null;
  /** Says whether it was saved. */
  onSave: (target: number | null) => Promise<boolean>;
  onClose: () => void;
}

/** Sets, changes or removes a target. It counts from today on. */
export function TargetForm({ kind, target, onSave, onClose }: Props) {
  const [values, setValues] = useState(toFields(kind, target));
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string>();
  const problemId = useId();
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => form.current?.querySelector("input")?.focus(), []);

  async function save(to: number | null) {
    if (saving) return;
    const { data, error } = targetChange(kind).safeParse({ target: to });
    if (error) {
      setProblem(error.issues[0]?.message);
      form.current?.querySelector("input")?.focus();
      return;
    }
    setProblem(undefined);
    setSaving(true);
    const saved = await onSave(data.target);
    setSaving(false);
    if (saved) onClose();
    else setProblem("Couldn't save. Try again.");
  }

  return (
    <form
      ref={form}
      noValidate
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        void save(fromFields(kind, values));
      }}
      onKeyDown={(event) => event.key === "Escape" && onClose()}
      className="mt-2 border-t pt-3"
    >
      <div className="flex flex-wrap items-center gap-2">
        <NumberFields
          kind={kind}
          about="target"
          values={values}
          invalid={problem !== undefined}
          describedBy={problemId}
          readOnly={saving}
          onType={(typed) => {
            setValues(typed);
            setProblem(undefined);
          }}
        />
        <div className="ml-auto flex gap-1">
          {target !== null && (
            <Button
              type="button"
              variant="ghost"
              aria-label={`Remove target: ${names[kind]}`}
              aria-disabled={saving}
              className="px-3"
              onClick={() => save(null)}
            >
              Remove
            </Button>
          )}
          <Button
            type="submit"
            aria-label={`Save target: ${names[kind]}`}
            aria-disabled={saving}
            className="px-3"
          >
            Save
          </Button>
        </div>
      </div>
      <p
        id={problemId}
        role="alert"
        className="text-base font-medium text-destructive"
      >
        {problem}
      </p>
    </form>
  );
}
