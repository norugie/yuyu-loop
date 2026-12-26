import { ArchiveRestore } from "lucide-react";
import { type ReactNode, useId } from "react";
import { Button } from "@/components/ui/button";
import { shortName, weekdayNames } from "@/dates";
import type { SavedHabit } from "../../../../shared/habits";
import { EditButton, HabitEditor } from "./habit-editor";
import { HabitName } from "./habit-name";
import {
  type HabitEdit,
  type RowActions,
  useHabitEdit,
} from "./use-habit-edit";

interface Props extends RowActions {
  habits: SavedHabit[];
}
interface RowProps extends RowActions {
  habit: SavedHabit;
}

const heading = "pb-2 align-bottom text-base font-normal text-muted-foreground";
const number = "pt-5 text-right align-top";
// A phone has no room for every column. Such a column has no width there, but
// screen readers still find it. Hiding it would leave a gap in the open form.
const wide = "max-md:w-0 max-md:p-0 max-md:*:sr-only";

const NameHeading = () => (
  <th scope="col" className={`${heading} text-left`}>
    Habit
  </th>
);
/** On a phone, the days are under the name. */
const DaysHeading = () => (
  <th scope="col" className={`${heading} text-left md:w-44 ${wide}`}>
    <span>Days</span>
  </th>
);
const RateHeading = () => (
  <th scope="col" className={`${heading} w-16 text-right md:w-32`}>
    Last 30 days
  </th>
);

/** All habits that aren't archived, with their numbers up to today */
export function HabitTable({ habits, ...actions }: Props) {
  return (
    <table aria-label="Habits" className="w-full table-fixed">
      <thead>
        <tr>
          <NameHeading />
          <DaysHeading />
          <th scope="col" className={`${heading} w-14 text-right md:w-20`}>
            Streak
          </th>
          {/* On a phone, this is under the form. */}
          <th scope="col" className={`${heading} text-right md:w-24 ${wide}`}>
            <span>Longest</span>
          </th>
          <RateHeading />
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
  return (
    <tbody className="border-t" {...edit.rowHandlers}>
      <Cells
        habit={habit}
        edit={edit}
        action={<EditButton habit={habit} edit={edit} />}
      >
        <td className={number}>
          <Count days={habit.progress?.streak} />
        </td>
        <td className={`${number} ${wide}`}>
          <span>
            <Count days={habit.progress?.longest} />
          </span>
        </td>
      </Cells>
      {edit.formOpen && (
        <tr>
          <td colSpan={6}>
            <HabitEditor habit={habit} edit={edit} />
          </td>
        </tr>
      )}
    </tbody>
  );
}

/** Habits that are put away */
export function ArchivedTable({ habits, ...actions }: Props) {
  const id = useId();
  return (
    <>
      <h2 id={id} className="mt-10 mb-2 text-2xl font-bold">
        Archived
      </h2>
      <table aria-labelledby={id} className="w-full table-fixed">
        <thead>
          <tr>
            <NameHeading />
            <DaysHeading />
            <th scope="col" className={`${heading} w-16 text-right md:w-36`}>
              Longest
            </th>
            <RateHeading />
            <th scope="col" className="w-13 md:w-24">
              <span className="sr-only">Restore</span>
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
  const restore = (
    <Button
      variant="secondary"
      aria-label={`Restore: ${habit.name}`}
      aria-disabled={edit.saving}
      className="max-md:size-11 max-md:p-0"
      onClick={edit.restore}
    >
      <ArchiveRestore aria-hidden="true" className="md:hidden" />
      <span className="max-md:hidden">Restore</span>
    </Button>
  );
  return (
    <tbody className="border-t" {...edit.rowHandlers}>
      <Cells habit={habit} edit={edit} action={restore}>
        <td className={number}>
          <Count days={habit.progress?.longest} />
        </td>
      </Cells>
    </tbody>
  );
}

interface CellsProps {
  habit: SavedHabit;
  edit: HabitEdit;
  action: ReactNode;
  /** The cells with the streaks */
  children: ReactNode;
}

/** The row with what both tables show */
function Cells({ habit, edit, action, children }: CellsProps) {
  const days = <Days weekdays={habit.weekdays} />;
  const last30 = habit.progress?.last30;
  return (
    <tr>
      <th
        scope="row"
        className="py-3 pr-3 text-left align-top font-normal md:pr-6"
      >
        <HabitName name={habit.name} edit={edit} />
        <div
          aria-hidden="true"
          className="text-base text-muted-foreground md:hidden"
        >
          {days}
        </div>
      </th>
      <td className={`pt-5 align-top ${wide}`}>
        <span>{days}</span>
      </td>
      {children}
      <td className={number}>
        <Value>
          {last30 && `${Math.round((last30.done / last30.counted) * 100)}%`}
        </Value>
      </td>
      <td className="py-3 text-right align-top">{action}</td>
    </tr>
  );
}

const Count = ({ days }: { days: number | undefined }) => (
  <Value>{days || undefined}</Value>
);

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
