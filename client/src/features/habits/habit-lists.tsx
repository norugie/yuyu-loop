import { type RefObject, useCallback, useLayoutEffect, useRef } from "react";
import { AddHabit } from "./add-habit";
import { CheckInRow } from "./check-in-row";
import { type HabitChange, isPast, type ReadyDay } from "./habit";
import { OtherHabits } from "./other-habits";
import type { useDay } from "./use-day";

type Changes = Pick<ReturnType<typeof useDay>, "add" | "change" | "setStatus">;

interface Props extends Changes {
  day: ReadyDay;
  /** Takes the focus when a row leaves and there are no other habits */
  title: RefObject<HTMLElement | null>;
}

/**
 * The habits of a day. Today's also has the form for a new one, and the habits
 * for other days.
 */
export function HabitLists({ day, title, add, change, setStatus }: Props) {
  const { date, habits, notDue, archived } = day;
  const past = isPast(day);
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
    // While another day is on its way, nothing can be changed on this one.
    <div
      inert={day.goingTo !== undefined}
      className="transition-opacity inert:opacity-50 inert:delay-300"
    >
      {habits.length > 0 && (
        // A name being typed can stay open at midnight, but not on a past day.
        <ul key={past ? date : "today"}>
          {habits.map((habit) => (
            <CheckInRow
              key={habit.id}
              habit={habit}
              readOnly={past}
              {...actions}
              onStatus={(to) => setStatus(habit.id, date, to)}
            />
          ))}
        </ul>
      )}
      {/* Only hidden, so what is filled in is still there after a look back. */}
      <div hidden={past}>
        <AddHabit day={day} onAdd={add} />
      </div>
      {!past && (
        <OtherHabits
          notDue={notDue}
          archived={archived}
          title={others}
          {...actions}
        />
      )}
    </div>
  );
}
