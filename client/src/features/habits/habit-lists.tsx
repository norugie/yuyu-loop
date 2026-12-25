import {
  Activity,
  type RefObject,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { AddHabit } from "./add-habit";
import { CheckInRow } from "./check-in-row";
import { type HabitChange, isPast, type ReadyDay } from "./habit";
import { HabitHistory } from "./habit-history";
import type { RowActions } from "./habit-row";
import { OtherHabits } from "./other-habits";
import type { useDay } from "./use-day";

type Changes = Pick<ReturnType<typeof useDay>, "add" | "change" | "setStatus">;

interface Props extends Changes {
  day: ReadyDay;
  /** Takes the focus when a row leaves and there are no other habits */
  title: RefObject<HTMLElement | null>;
  /** Shows another day */
  onGo: (date: string) => void;
}

/**
 * The habits of a day. Today's also has the form for a new one, and the habits
 * for other days.
 */
export function HabitLists(props: Props) {
  const { day, title, onGo, add, change, setStatus } = props;
  const past = isPast(day);
  // Today's list stays while a past day is shown, with everything that is open
  // or typed in it.
  const [today, setToday] = useState(day);
  if (!past && day !== today) setToday(day);
  const others = useRef<HTMLElement>(null);
  const focusWasLost = useRef(false);

  // The row that leaves can be the one that makes "Other habits" appear, so
  // this waits until the whole page is updated.
  useLayoutEffect(() => {
    if (!focusWasLost.current) return;
    focusWasLost.current = false;
    (others.current ?? title.current)?.focus();
  });
  const onLeave = useCallback(() => {
    focusWasLost.current = true;
  }, []);
  const actionsOn = ({ date, loads }: ReadyDay): RowActions => ({
    onChange: (id: number, values: HabitChange) => change(id, date, values),
    onLeave,
    history: (habit) => (
      <HabitHistory
        habit={habit}
        today={date}
        loads={loads}
        onGo={(to) => {
          title.current?.focus();
          onGo(to);
        }}
      />
    ),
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
        <OtherHabits
          notDue={today.notDue}
          archived={today.archived}
          title={others}
          {...actionsOn(today)}
        />
      </Activity>
    </div>
  );
}
