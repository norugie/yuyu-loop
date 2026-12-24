import { type FormEvent, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function HabitForm({ onAdd }: { onAdd: (name: string) => void }) {
  const [error, setError] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = input.current?.value.trim() ?? "";
    setError(name === "");
    if (name) {
      onAdd(name);
      event.currentTarget.reset();
    }
    input.current?.focus();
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
          aria-invalid={error}
          aria-describedby={error ? "habit-name-error" : undefined}
          onChange={() => setError(false)}
        />
        <Button type="submit">Add habit</Button>
      </div>
      <p
        id="habit-name-error"
        role="alert"
        className="mt-1.5 text-base font-medium text-destructive"
      >
        {error && "Give the habit a name first."}
      </p>
    </form>
  );
}
