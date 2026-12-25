import { type FormEvent, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  type AddedHabit,
  type NewHabit,
  newHabit,
} from "../../../../shared/habits";
import { weekdayLabel } from "./day-label";
import { WeekdayPicker } from "./weekday-picker";

type State =
  | { is: "ready" | "saving" | "failed" }
  | { is: "invalid"; field: "name" | "weekdays"; message: string }
  | { is: "added"; firstDay: string };

interface Props {
  /** The day the list is for */
  today: string;
  /** Gives nothing if the habit couldn't be saved. */
  onAdd: (habit: NewHabit) => Promise<AddedHabit | undefined>;
}

const isSame = (a: NewHabit, b: NewHabit) =>
  a.name === b.name && a.weekdays.join() === b.weekdays.join();

export function HabitForm({ today, onAdd }: Props) {
  const [state, setState] = useState<State>({ is: "ready" });
  const input = useRef<HTMLInputElement>(null);
  /** What was sent but not confirmed. It may have been saved. */
  const unconfirmed = useRef<NewHabit>(undefined);
  const saving = state.is === "saving";
  const invalid = state.is === "invalid" ? state.field : undefined;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = event.currentTarget;
    const values = new FormData(form);

    const { data, error } = newHabit.safeParse({
      requestId: crypto.randomUUID(),
      name: values.get("name"),
      weekdays: values.getAll("weekdays").map(Number),
    });
    if (error) {
      const [issue] = error.issues;
      const field = issue?.path[0] === "weekdays" ? "weekdays" : "name";
      form.querySelector<HTMLInputElement>(`[name=${field}]`)?.focus();
      setState({ is: "invalid", field, message: issue?.message ?? "" });
      return;
    }

    input.current?.focus();
    // Sending the same habit again keeps its request id, so it is saved once.
    const last = unconfirmed.current;
    const habit = last && isSame(last, data) ? last : data;
    unconfirmed.current = habit;
    setState({ is: "saving" });
    const added = await onAdd(habit);
    if (!added) {
      setState({ is: "failed" });
      return;
    }
    unconfirmed.current = undefined;
    form.reset();
    setState({ is: "added", firstDay: added.firstDay });
  }

  const edited = () => setState({ is: "ready" });

  return (
    <form noValidate onSubmit={submit} className="space-y-3 border-t pt-5">
      <Label htmlFor="habit-name" className="sr-only">
        Habit name
      </Label>
      <Input
        ref={input}
        id="habit-name"
        name="name"
        autoComplete="off"
        readOnly={saving}
        aria-invalid={invalid === "name"}
        aria-describedby="habit-error"
        onChange={edited}
      />
      <div className="flex flex-col gap-3 sm:flex-row sm:justify-between">
        <WeekdayPicker
          invalid={invalid === "weekdays"}
          describedBy="habit-error"
          disabled={saving}
          onChange={edited}
        />
        <Button type="submit" aria-disabled={saving}>
          {saving ? "Saving…" : "Add habit"}
        </Button>
      </div>
      <div className="text-base font-medium">
        <p id="habit-error" role="alert" className="text-destructive">
          {state.is === "invalid" && state.message}
          {state.is === "failed" && "Couldn't save. Try again."}
        </p>
        <p role="status">
          {state.is === "added" &&
            state.firstDay > today &&
            `First up on ${weekdayLabel(state.firstDay)}.`}
        </p>
      </div>
    </form>
  );
}
