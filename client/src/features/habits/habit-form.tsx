import { type FormEvent, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { habitName } from "../../../../shared/habits";

type State =
  { is: "ready" | "saving" | "failed" } | { is: "invalid"; message: string };

/** onAdd says whether the habit was saved. */
export function HabitForm({
  onAdd,
}: {
  onAdd: (name: string) => Promise<boolean>;
}) {
  const [state, setState] = useState<State>({ is: "ready" });
  const input = useRef<HTMLInputElement>(null);
  const saving = state.is === "saving";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = event.currentTarget;
    input.current?.focus();

    const name = habitName.safeParse(input.current?.value);
    if (!name.success) {
      const message = name.error.issues[0]?.message ?? "";
      setState({ is: "invalid", message });
      return;
    }
    setState({ is: "saving" });
    const saved = await onAdd(name.data);
    if (saved) form.reset();
    setState({ is: saved ? "ready" : "failed" });
  }

  return (
    <form noValidate onSubmit={submit} className="border-t pt-5">
      <Label htmlFor="habit-name" className="sr-only">
        Habit name
      </Label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Input
          ref={input}
          id="habit-name"
          name="name"
          autoComplete="off"
          readOnly={saving}
          aria-invalid={state.is === "invalid"}
          aria-describedby="habit-name-error"
          onChange={() => setState({ is: "ready" })}
        />
        <Button type="submit" aria-disabled={saving}>
          {saving ? "Saving…" : "Add habit"}
        </Button>
      </div>
      <p
        id="habit-name-error"
        role="alert"
        className="mt-1.5 text-base font-medium text-destructive"
      >
        {state.is === "invalid" && state.message}
        {state.is === "failed" && "Couldn't save. Try again."}
      </p>
    </form>
  );
}
