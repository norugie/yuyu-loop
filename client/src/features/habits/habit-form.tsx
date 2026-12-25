import { type FormEvent, type ReactNode, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { type HabitDetails, habitDetails } from "../../../../shared/habits";
import { WeekdayPicker } from "./weekday-picker";

type State =
  | { is: "ready" | "saving" | "failed" }
  | { is: "invalid"; field: "name" | "weekdays"; message: string };

interface Props {
  name: string;
  weekdays: number[];
  submitLabel: string;
  className: string;
  /** While something else about the habit is being saved */
  locked?: boolean;
  onEdit?: () => void;
  /** Says whether it was saved. Then the form goes back to how it started. */
  onSave: (details: HabitDetails) => Promise<boolean>;
  /** More buttons, before the one that saves */
  children?: ReactNode;
}

/** The name and the days of a habit, new or not */
export function HabitForm(props: Props) {
  const [state, setState] = useState<State>({ is: "ready" });
  const id = useId();
  const saving = state.is === "saving";
  const invalid = state.is === "invalid" ? state.field : undefined;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || props.locked) return;
    const form = event.currentTarget;
    const focus = (field: "name" | "weekdays") =>
      form.querySelector<HTMLInputElement>(`[name=${field}]`)?.focus();
    const values = new FormData(form);

    const { data, error } = habitDetails.safeParse({
      name: values.get("name"),
      weekdays: values.getAll("weekdays").map(Number),
    });
    if (error) {
      const [issue] = error.issues;
      const field = issue?.path[0] === "weekdays" ? "weekdays" : "name";
      focus(field);
      setState({ is: "invalid", field, message: issue?.message ?? "" });
      return;
    }
    focus("name");
    setState({ is: "saving" });
    const saved = await props.onSave(data);
    if (saved) form.reset();
    setState({ is: saved ? "ready" : "failed" });
  }

  function edited() {
    setState({ is: "ready" });
    props.onEdit?.();
  }

  return (
    <form
      noValidate
      onSubmit={submit}
      className={`space-y-3 ${props.className}`}
    >
      <Label htmlFor={`${id}-name`} className="sr-only">
        Habit name
      </Label>
      <Input
        id={`${id}-name`}
        name="name"
        autoComplete="off"
        defaultValue={props.name}
        readOnly={saving}
        aria-invalid={invalid === "name"}
        aria-describedby={`${id}-error`}
        onChange={edited}
      />
      <div className="flex flex-col gap-3 sm:flex-row sm:justify-between">
        <WeekdayPicker
          chosen={props.weekdays}
          invalid={invalid === "weekdays"}
          describedBy={`${id}-error`}
          disabled={saving}
          onChange={edited}
        />
        <div className="flex gap-3">
          {props.children}
          <Button
            type="submit"
            aria-disabled={saving || props.locked}
            className="flex-1 sm:flex-none"
          >
            {saving ? "Saving…" : props.submitLabel}
          </Button>
        </div>
      </div>
      <p
        id={`${id}-error`}
        role="alert"
        className="text-base font-medium text-destructive"
      >
        {state.is === "invalid" && state.message}
        {state.is === "failed" && "Couldn't save. Try again."}
      </p>
    </form>
  );
}
