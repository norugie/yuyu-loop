import { useRef, useState } from "react";
import type {
  AddedHabit,
  HabitDetails,
  NewHabit,
} from "../../../../shared/habits";
import { weekdayLabel } from "./day-label";
import { canRepeat, type ReadyDay } from "./habit";
import { HabitForm } from "./habit-form";

const everyDay = [0, 1, 2, 3, 4, 5, 6];

interface Props {
  day: ReadyDay;
  /** Gives nothing if the habit couldn't be saved. */
  onAdd: (habit: NewHabit) => Promise<AddedHabit | undefined>;
}

export function AddHabit({ day, onAdd }: Props) {
  /** Of the habit that was just added */
  const [firstDay, setFirstDay] = useState<string>();
  /** The request ids of habits that were sent but not confirmed. They may have been saved. */
  const unconfirmed = useRef(new Map<string, string>());

  async function save(details: HabitDetails): Promise<boolean> {
    // Sending the same habit again keeps its request id, so it is saved once.
    const same = `${details.weekdays} ${details.name}`;
    const last = unconfirmed.current.get(same);
    const requestId =
      last && canRepeat(day, last, details) ? last : crypto.randomUUID();
    unconfirmed.current.set(same, requestId);
    setFirstDay(undefined);
    const added = await onAdd({ ...details, requestId });
    if (!added) return false;
    unconfirmed.current.delete(same);
    setFirstDay(added.firstDay);
    return true;
  }

  return (
    <>
      <HabitForm
        name=""
        weekdays={everyDay}
        showLabel={day.habits.length + day.notDue.length === 0}
        submitLabel="Add habit"
        className="border-t pt-5"
        onEdit={() => setFirstDay(undefined)}
        onSave={save}
      />
      <p role="status" className="text-base font-medium">
        {firstDay &&
          firstDay > day.today &&
          `First up on ${weekdayLabel(firstDay)}.`}
      </p>
    </>
  );
}
