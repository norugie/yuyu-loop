import type { ReactNode } from "react";
import type { SavedHabit } from "../../../../shared/habits";
import { HabitEditor, ToggleButton } from "./habit-editor";
import { HabitName, type NameLook } from "./habit-name";
import { type RowActions, useHabitEdit } from "./use-habit-edit";

interface Props extends RowActions, NameLook {
  habit: SavedHabit;
  /** Without renaming and editing */
  readOnly?: boolean;
  /** Before the name */
  lead?: ReactNode;
  /** At the end of the row */
  action?: ReactNode;
}

/** A habit in a list, which can be renamed, changed and archived where it stands */
export function HabitRow(props: Props) {
  const { habit, readOnly, onChange, onLeave, history, lead, action, ...look } =
    props;
  const edit = useHabitEdit(habit, { onChange, onLeave, history });
  return (
    <li className="border-t py-3" {...edit.rowHandlers}>
      <div className="flex items-start gap-2 sm:gap-3">
        {lead}
        <div className="min-w-0 flex-1">
          <HabitName
            name={habit.name}
            edit={edit}
            readOnly={readOnly}
            {...look}
          />
        </div>
        {action}
        {!readOnly && (
          <ToggleButton label={`Edit: ${habit.name}`} edit={edit} />
        )}
      </div>
      {edit.formOpen && (
        <HabitEditor habit={habit} edit={edit} history={history} />
      )}
    </li>
  );
}
