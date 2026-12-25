import { Activity, type RefObject, useState } from "react";
import { AddHabit } from "./add-habit";
import { CheckInRow } from "./check-in-row";
import { isPast, type ReadyDay } from "./habit";
import type { useDay } from "./use-day";
import { useRowActions } from "./use-row-actions";

type Changes = Pick<ReturnType<typeof useDay>, "add" | "change" | "setStatus">;

interface Props extends Changes {
  day: ReadyDay;
  /** Takes the focus when a row leaves */
  title: RefObject<HTMLElement | null>;
  /** Shows another day */
  onGo: (date: string) => void;
}

/**
 * The habits of a day. Today's also has the form for a new one.
 */
export function HabitLists(props: Props) {
  const { day, title, onGo, add, change, setStatus } = props;
  const past = isPast(day);
  // Today's list stays while a past day is shown, with everything that is open
  // or typed in it.
  const [today, setToday] = useState(day);
  if (!past && day !== today) setToday(day);
  const actionsOn = useRowActions({
    change,
    title,
    onGo: (to) => {
      title.current?.focus();
      onGo(to);
    },
  });
  const list = (shown: ReadyDay) =>
    shown.habits.length > 0 && (
      <ul key={isPast(shown) ? shown.date : "today"}>
        {shown.habits.map((habit) => (
          <CheckInRow
            key={habit.id}
            habit={habit}
            readOnly={isPast(shown)}
            {...actionsOn(shown)}
            onStatus={(to) => setStatus(habit.id, shown.date, to)}
          />
        ))}
      </ul>
    );

  return (
    // While another day is on its way, nothing can be changed on this one.
    <div
      inert={day.goingTo !== undefined}
      className="transition-opacity inert:opacity-50 inert:delay-300"
    >
      {past && list(day)}
      <Activity mode={past ? "hidden" : "visible"}>
        {list(today)}
        <AddHabit day={day} onAdd={add} />
      </Activity>
    </div>
  );
}
