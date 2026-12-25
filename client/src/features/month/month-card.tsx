import { formatDate, shortName, weekdayNames, yearIfOther } from "@/dates";
import type { DayTotal } from "../../../../shared/month";
import { daysOfMonth, weekdayOf } from "../../../../shared/weekdays";
import { type Strength, strengthOf, strengths } from "./strength";
import { useMonth } from "./use-month";

const colors: Record<Strength, string> = {
  0: "bg-month-0",
  1: "bg-month-1",
  2: "bg-month-2",
  3: "bg-month-3",
  4: "bg-month-4",
};
// Keeps its colors when the system replaces all others with a few of its own
const block = "rounded-md forced-color-adjust-none";

interface Props {
  /** The day that is shown beside it. Its month is the one in the card. */
  date: string;
  today: string;
  /** Loads the month again when this changes */
  loads: number;
}

/**
 * How much was done on each day of a month, to look at only. It is a table, so
 * screen readers can go through the days, or skip them all.
 */
export function MonthCard({ date, today, loads }: Props) {
  const month = date.slice(0, 7);
  const days = useMonth(month, loads);
  const failed = days === "failed";
  const totals = new Map(
    failed ? [] : days?.map((day) => [day.date, day] as const),
  );
  return (
    <div className="rounded-2xl bg-card p-4 text-card-foreground">
      <h2 id="month-title" className="text-xl font-bold">
        {formatDate(date, { month: "long", year: yearIfOther(date, today) })}
      </h2>
      {/* The space around the outer blocks lies outside the card's own. */}
      <div className="-mx-[3px]">
        <table aria-labelledby="month-title" className="w-full table-fixed">
          <thead>
            <tr>
              {weekdayNames.map((name) => (
                <th
                  key={name}
                  scope="col"
                  className="pt-2 pb-0.5 text-base font-normal text-muted-foreground"
                >
                  <span aria-hidden="true">{shortName(name)}</span>
                  <span className="sr-only">{name}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeksOf(month).map((week) => (
              <tr key={week.find(Boolean)}>
                {week.map((day, weekday) => (
                  <td key={weekdayNames[weekday]} className="p-[3px]">
                    {day && <Block date={day} total={totals.get(day)} />}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-2 flex h-6 items-center justify-end gap-1 text-base text-muted-foreground">
        {failed ? <p>Couldn't load this month</p> : <Scale />}
      </div>
    </div>
  );
}

/** Rows from Sunday to Saturday, with gaps before the first day and after the last */
function weeksOf(month: string): (string | undefined)[][] {
  const dates = daysOfMonth(month);
  const before = weekdayOf(`${month}-01`);
  const rows = Math.ceil((before + dates.length) / 7);
  return Array.from({ length: rows }, (_, row) =>
    weekdayNames.map((_, weekday) => dates[row * 7 + weekday - before]),
  );
}

/** Without a total, the day is still to come or isn't loaded. */
function Block({ date, total }: { date: string; total: DayTotal | undefined }) {
  const color = total ? colors[strengthOf(total)] : "bg-month-to-come";
  return (
    <div className={`h-7.5 ${block} ${color}`}>
      <span className="sr-only">
        {formatDate(date, { day: "numeric", month: "long" })}
        {total && `, ${inWords(total)}`}
      </span>
    </div>
  );
}

const inWords = ({ done, counted }: DayTotal) =>
  counted === 0 ? "nothing due" : `${done} of ${counted} done`;

/** The table says the same in words. */
function Scale() {
  return (
    <div aria-hidden="true" className="flex items-center gap-1">
      <span className="mr-1">Less</span>
      {strengths.map((strength) => (
        <span
          key={strength}
          className={`size-3.5 rounded-sm forced-color-adjust-none ${colors[strength]}`}
        />
      ))}
      <span className="ml-1">More</span>
    </div>
  );
}
