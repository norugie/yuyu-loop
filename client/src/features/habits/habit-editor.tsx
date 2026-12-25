import { Pencil, X } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { SavedHabit } from "../../../../shared/habits";
import { HabitForm } from "./habit-form";
import type { HabitEdit, RowActions } from "./use-habit-edit";

/** Opens and closes what is under a habit's row */
export function ToggleButton(props: {
  /** What it opens, and of which habit */
  label: string;
  edit: HabitEdit;
  /** A pencil if left out */
  icon?: ReactNode;
}) {
  const { formOpen, saving, toggle, toggleForm } = props.edit;
  return (
    <Button
      ref={toggle}
      variant="icon"
      aria-label={props.label}
      aria-expanded={formOpen}
      aria-disabled={saving}
      onClick={toggleForm}
    >
      {formOpen ? (
        <X aria-hidden="true" />
      ) : (
        (props.icon ?? <Pencil aria-hidden="true" />)
      )}
    </Button>
  );
}

interface Props extends Pick<RowActions, "history"> {
  habit: SavedHabit;
  edit: HabitEdit;
}

/** What opens under a habit: its form, and its history */
export function HabitEditor({ habit, edit, history }: Props) {
  return (
    <>
      <HabitForm
        name={edit.draft}
        weekdays={habit.weekdays}
        submitLabel="Save"
        locked={edit.saving}
        className="pt-2 pb-3"
        onSave={edit.saveForm}
      >
        <Button
          variant="secondary"
          aria-disabled={edit.saving}
          onClick={() => edit.attempt({ archived: true })}
        >
          Archive
        </Button>
      </HabitForm>
      {history(habit)}
    </>
  );
}
