import { Pencil, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { SavedHabit } from "../../../../shared/habits";
import { HabitForm } from "./habit-form";
import { HabitNumbers } from "./habit-numbers";
import type { HabitEdit } from "./use-habit-edit";

interface Props {
  habit: SavedHabit;
  edit: HabitEdit;
}

/** Opens and closes the editor of a habit */
export function EditButton({ habit, edit }: Props) {
  return (
    <Button
      ref={edit.toggle}
      variant="icon"
      aria-label={`Edit: ${habit.name}`}
      aria-expanded={edit.formOpen}
      aria-disabled={edit.saving}
      onClick={edit.toggleForm}
    >
      {edit.formOpen ? <X aria-hidden="true" /> : <Pencil aria-hidden="true" />}
    </Button>
  );
}

/** What opens under a habit: its form, and its numbers */
export function HabitEditor({ habit, edit }: Props) {
  return (
    <>
      <HabitForm
        name={habit.name}
        typedName={edit.draft}
        weekdays={habit.weekdays}
        submitLabel="Save"
        locked={edit.saving}
        className="pt-2 pb-3"
        onSave={(_, typed) => edit.saveForm(typed)}
      >
        <Button
          variant="secondary"
          aria-disabled={edit.saving}
          onClick={() => edit.attempt({ archived: true })}
        >
          Archive
        </Button>
      </HabitForm>
      {habit.progress && <HabitNumbers {...habit.progress} />}
    </>
  );
}
