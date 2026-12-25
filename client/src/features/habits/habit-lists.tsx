import { type RefObject, useCallback, useLayoutEffect, useRef } from "react";
import { AddHabit } from "./add-habit";
import { CheckInRow } from "./check-in-row";
import type { HabitChange, ReadyToday } from "./habit";
import { OtherHabits } from "./other-habits";
import type { useToday } from "./use-today";

type Changes = Pick<
  ReturnType<typeof useToday>,
  "add" | "change" | "setStatus"
>;

interface Props extends Changes {
  today: ReadyToday;
  /** Takes the focus when a row leaves and there are no other habits */
  title: RefObject<HTMLElement | null>;
}

/** Today's habits, the form for a new one, and the habits for other days */
export function HabitLists({ today, title, add, change, setStatus }: Props) {
  const { date, habits, notDue, archived } = today;
  const others = useRef<HTMLElement>(null);
  const focusWasLost = useRef(false);

  // The row that leaves can be the one that makes "Other habits" appear, so
  // this waits until the whole page is updated.
  useLayoutEffect(() => {
    if (!focusWasLost.current) return;
    focusWasLost.current = false;
    (others.current ?? title.current)?.focus();
  });
  const actions = {
    onChange: (id: number, values: HabitChange) => change(id, date, values),
    onLeave: useCallback(() => {
      focusWasLost.current = true;
    }, []),
  };

  return (
    <>
      {habits.length > 0 && (
        <ul>
          {habits.map((habit) => (
            <CheckInRow
              key={habit.id}
              habit={habit}
              {...actions}
              onStatus={(to) => setStatus(habit.id, date, to)}
            />
          ))}
        </ul>
      )}
      <AddHabit today={today} onAdd={add} />
      <OtherHabits
        notDue={notDue}
        archived={archived}
        title={others}
        {...actions}
      />
    </>
  );
}
