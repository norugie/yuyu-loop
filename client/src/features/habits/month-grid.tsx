import {
  type KeyboardEvent,
  type RefObject,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { DayState, HabitStatus } from "../../../../shared/habits";
import { daysOfMonth, weekdayOf } from "../../../../shared/weekdays";
import { dayLabel, monthLabel } from "./day-label";
import { StatusBox } from "./status-box";
import { shortName, weekdayNames } from "./weekday-names";

/** An empty box, as on the list of that day. It is also called open there. */
const boxOf: Record<DayState, HabitStatus | undefined> = {
  done: "done",
  skipped: "skipped",
  missed: "open",
  open: "open",
  notDue: undefined,
  future: undefined,
};
const wordOf: Record<DayState, string> = {
  done: ", done",
  skipped: ", skipped",
  missed: ", open",
  open: ", open",
  notDue: ", not due",
  future: "",
};

/** How many days each key moves */
const steps: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -7,
  ArrowDown: 7,
};

interface Props {
  month: string;
  today: string;
  /** Empty until they are loaded. The days themselves are there already. */
  states: ReadonlyMap<string, DayState>;
  onGo: (date: string) => void;
  /** Takes the focus over when the calendar goes away while it has the focus */
  focusAfter: RefObject<HTMLElement | null>;
}

/**
 * A month from Sunday to Saturday. The days that can be opened are one stop for
 * the Tab key together, and the arrow keys go from one to the next.
 */
export function MonthGrid(props: Props) {
  const { month, today, states, onGo, focusAfter } = props;
  const table = useRef<HTMLTableElement>(null);
  const [focused, setFocused] = useState("");
  const days = daysOfMonth(month);
  const canOpen = (date: string) => {
    const state = states.get(date);
    return date < today && state !== undefined && boxOf[state] !== undefined;
  };
  const tabStop =
    days.includes(focused) && canOpen(focused)
      ? focused
      : days.findLast(canOpen);

  useLayoutEffect(() => {
    const element = table.current;
    return () => {
      if (element?.contains(document.activeElement))
        focusAfter.current?.focus();
    };
  }, [focusAfter]);

  function move(event: KeyboardEvent) {
    const step = steps[event.key];
    // With Alt, for example, the arrow keys belong to the browser.
    const isShortcut = event.altKey || event.ctrlKey || event.metaKey;
    if (!step || !tabStop || isShortcut) return;
    event.preventDefault();
    let to = days.indexOf(tabStop) + step;
    while (days[to] && !canOpen(days[to])) to += step;
    table.current
      ?.querySelector<HTMLElement>(`[data-date="${days[to]}"]`)
      ?.focus();
  }

  // Empty places before the first day, so it stands under its weekday
  const places = [...Array<undefined>(weekdayOf(days[0] ?? "")), ...days];
  const weeks = Array.from(
    { length: Math.ceil(places.length / 7) },
    (_, week) =>
      weekdayNames.map((name, day) => ({ name, date: places[week * 7 + day] })),
  );

  return (
    <table
      ref={table}
      aria-label={monthLabel(month)}
      onKeyDown={move}
      className="w-full table-fixed"
    >
      <thead>
        <tr>
          {weekdayNames.map((name) => (
            <th
              key={name}
              scope="col"
              className="h-7 text-base font-normal text-muted-foreground"
            >
              <span aria-hidden="true">{shortName(name)}</span>
              <span className="sr-only">{name}</span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {weeks.map((week, index) => (
          <tr key={index}>
            {week.map(({ name, date }) => (
              <td key={name} className="p-0">
                {date && canOpen(date) ? (
                  <button
                    type="button"
                    data-date={date}
                    tabIndex={date === tabStop ? 0 : -1}
                    onFocus={() => setFocused(date)}
                    onClick={() => onGo(date)}
                    className={`${dayStyle} group cursor-pointer rounded-lg -outline-offset-2 hover:underline`}
                  >
                    <DayInMonth
                      date={date}
                      today={today}
                      state={states.get(date)}
                    />
                  </button>
                ) : (
                  date && (
                    <div
                      aria-current={date === today ? "date" : undefined}
                      className={`${dayStyle} text-muted-foreground aria-[current]:font-bold aria-[current]:text-foreground`}
                    >
                      <DayInMonth
                        date={date}
                        today={today}
                        state={states.get(date)}
                      />
                    </div>
                  )
                )}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const dayStyle = "flex h-14 w-full flex-col items-center text-base leading-7";

function DayInMonth(props: {
  date: string;
  today: string;
  state: DayState | undefined;
}) {
  const { date, today, state } = props;
  const box = state && boxOf[state];
  return (
    <>
      <span aria-hidden="true">{Number(date.slice(8))}</span>
      <span className="sr-only">
        {dayLabel(date, today)}
        {state && wordOf[state]}
      </span>
      {box && (
        <StatusBox
          status={box}
          className="size-5 rounded-sm [&_svg]:size-3.5"
        />
      )}
    </>
  );
}
