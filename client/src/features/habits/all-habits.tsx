import type { RefObject } from "react";
import { AddHabit } from "./add-habit";
import type { ReadyDay } from "./habit";
import { ArchivedTable, HabitTable } from "./habit-table";
import type { useDay } from "./use-day";
import { useRowActions } from "./use-row-actions";

interface Props extends Pick<ReturnType<typeof useDay>, "add" | "change"> {
  day: ReadyDay;
  title: RefObject<HTMLElement | null>;
  onOpenDay: (date: string) => void;
}

/** Every habit, whichever day it is for, in the order they were added */
export function AllHabits({ day, title, add, change, onOpenDay }: Props) {
  const actions = useRowActions({ change, title, onGo: onOpenDay })(day);
  const active = [...day.habits, ...day.notDue].sort((a, b) => a.id - b.id);
  return (
    <>
      {active.length > 0 && <HabitTable habits={active} {...actions} />}
      <AddHabit day={day} onAdd={add} />
      {day.archived.length > 0 && (
        <ArchivedTable habits={day.archived} {...actions} />
      )}
    </>
  );
}
