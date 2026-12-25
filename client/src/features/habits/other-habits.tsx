import type { RefObject } from "react";
import type { SavedHabit } from "../../../../shared/habits";
import { HabitRow, type RowActions } from "./habit-row";
import { shortName, weekdayNames } from "./weekday-names";

interface Props extends RowActions {
  notDue: SavedHabit[];
  archived: SavedHabit[];
  title: RefObject<HTMLElement | null>;
}

/** The habits that aren't on today's list */
export function OtherHabits({ notDue, archived, title, ...actions }: Props) {
  if (notDue.length + archived.length === 0) return null;
  return (
    <details className="mt-6 border-t">
      <summary
        ref={title}
        className="min-h-11 cursor-pointer rounded-lg py-3 font-bold"
      >
        Other habits
      </summary>
      <ul>
        {notDue.map((habit) => (
          <HabitRow
            key={habit.id}
            habit={habit}
            {...actions}
            note={<Days weekdays={habit.weekdays} />}
          />
        ))}
        {archived.map((habit) => (
          <HabitRow
            key={habit.id}
            habit={habit}
            {...actions}
            archived
            nameStyle="text-muted-foreground"
          />
        ))}
      </ul>
    </details>
  );
}

function Days({ weekdays }: { weekdays: number[] }) {
  const names = weekdayNames.filter((_, day) => weekdays.includes(day));
  return (
    <span className="block text-base text-muted-foreground">
      <span aria-hidden="true">{names.map(shortName).join(" ")}</span>
      <span className="sr-only">{names.join(", ")}</span>
    </span>
  );
}
