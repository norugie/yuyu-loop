import { CalendarDays } from "lucide-react";
import { type ReactNode, useId } from "react";
import { Button } from "@/components/ui/button";
import type { SavedHabit } from "../../../../shared/habits";
import { HabitEditor, ToggleButton } from "./habit-editor";
import { HabitName } from "./habit-name";
import {
  type HabitEdit,
  type RowActions,
  useHabitEdit,
} from "./use-habit-edit";
import { shortName, weekdayNames } from "./weekday-names";

interface Props extends RowActions {
  habits: SavedHabit[];
}
interface RowProps extends RowActions {
  habit: SavedHabit;
}

// On a phone there is room for the most important columns only. The others have
// no width there, but screen readers still find them. The days are under the
// name then, and the longest streak is in the history.
const wide = "max-md:w-0 max-md:p-0 *:max-md:sr-only";
const heading =
  "pb-2 text-right align-bottom text-base font-normal text-muted-foreground";
const daysHeading = `${heading} ${wide} w-44 text-left`;
const number = "pt-5 text-right align-top";

/** All habits that aren't archived, with their numbers up to today */
export function HabitTable({ habits, ...actions }: Props) {
  return (
    <table aria-label="Habits" className="w-full table-fixed">
      <thead>
        <tr>
          <th scope="col" className={`${heading} text-left`}>
            Habit
          </th>
          <th scope="col" className={daysHeading}>
            Days
          </th>
          <th scope="col" className={`${heading} w-14 md:w-20`}>
            Streak
          </th>
          <th scope="col" className={`${heading} ${wide} w-24`}>
            Longest
          </th>
          <th scope="col" className={`${heading} w-16 md:w-32`}>
            Last 30 days
          </th>
          <th scope="col" className="w-13 md:w-16">
            <span className="sr-only">Edit</span>
          </th>
        </tr>
      </thead>
      {habits.map((habit) => (
        <TableRow key={habit.id} habit={habit} {...actions} />
      ))}
    </table>
  );
}

function TableRow({ habit, ...actions }: RowProps) {
  const edit = useHabitEdit(habit, actions);
  const { streak, longest, last30 } = habit.progress ?? {};
  const percent = last30 && Math.round((last30.done / last30.counted) * 100);
  return (
    <RowGroup
      habit={habit}
      edit={edit}
      opened={
        <HabitEditor habit={habit} edit={edit} history={actions.history} />
      }
    >
      <td className={number}>
        <Value>{streak || undefined}</Value>
      </td>
      <td className={`${number} ${wide}`}>
        <Value>{longest || undefined}</Value>
      </td>
      <td className={number}>
        <Value>{last30 && `${percent}%`}</Value>
      </td>
      <td className="py-3 text-right align-top">
        <ToggleButton label={`Edit: ${habit.name}`} edit={edit} />
      </td>
    </RowGroup>
  );
}

/** Habits that are put away, with their history */
export function ArchivedTable({ habits, ...actions }: Props) {
  const id = useId();
  return (
    <>
      <h2 id={id} className="mt-10 mb-2 text-2xl font-bold">
        Archived
      </h2>
      <table aria-labelledby={id} className="w-full table-fixed">
        <thead className="sr-only">
          <tr>
            <th scope="col">Habit</th>
            <th scope="col" className={daysHeading}>
              Days
            </th>
            <th scope="col" className="w-26">
              Restore
            </th>
            <th scope="col" className="w-13 md:w-16">
              History
            </th>
          </tr>
        </thead>
        {habits.map((habit) => (
          <ArchivedRow key={habit.id} habit={habit} {...actions} />
        ))}
      </table>
    </>
  );
}

function ArchivedRow({ habit, ...actions }: RowProps) {
  const edit = useHabitEdit(habit, actions);
  return (
    <RowGroup habit={habit} edit={edit} opened={actions.history(habit)}>
      <td className="py-3 text-right align-top">
        <Button
          variant="secondary"
          aria-label={`Restore: ${habit.name}`}
          aria-disabled={edit.saving}
          onClick={edit.restore}
        >
          Restore
        </Button>
      </td>
      <td className="py-3 text-right align-top">
        <ToggleButton
          label={`History: ${habit.name}`}
          edit={edit}
          icon={<CalendarDays aria-hidden="true" />}
        />
      </td>
    </RowGroup>
  );
}

/** One habit: its row, and what is open under it */
function RowGroup(props: {
  habit: SavedHabit;
  edit: HabitEdit;
  opened: ReactNode;
  /** The cells after the name and the days */
  children: ReactNode;
}) {
  const { habit, edit, opened, children } = props;
  const days = <Days weekdays={habit.weekdays} />;
  return (
    <tbody className="border-t" {...edit.rowHandlers}>
      <tr>
        <th scope="row" className="py-3 text-left align-top font-normal">
          <HabitName name={habit.name} edit={edit} />
          <div className="text-base text-muted-foreground md:hidden">
            {days}
          </div>
        </th>
        <td className={`${wide} pt-5 align-top`}>{days}</td>
        {children}
      </tr>
      {edit.formOpen && (
        <tr>
          <td colSpan={6} className="pb-3">
            {opened}
          </td>
        </tr>
      )}
    </tbody>
  );
}

/** A dash when there is nothing to show yet */
function Value({ children }: { children: ReactNode }) {
  return (
    children ?? (
      <>
        <span aria-hidden="true">–</span>
        <span className="sr-only">None yet</span>
      </>
    )
  );
}

function Days({ weekdays }: { weekdays: number[] }) {
  if (weekdays.length === 7) return "Every day";
  const names = weekdayNames.filter((_, day) => weekdays.includes(day));
  return (
    <>
      <span aria-hidden="true">{names.map(shortName).join(" ")}</span>
      <span className="sr-only">{names.join(", ")}</span>
    </>
  );
}
