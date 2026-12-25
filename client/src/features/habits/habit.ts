import type {
  AddedHabit,
  HabitStatus,
  NewHabit,
  SavedHabit,
  TodayAnswer,
} from "../../../../shared/habits";

/** What the box can change a habit to. Skipping comes with task 3.2. */
export type NewStatus = Exclude<HabitStatus, "skipped">;

/** A change that isn't saved. It keeps its target, so "Try again" repeats the right one. */
interface UnsavedChange {
  to: NewStatus;
  state: "saving" | "failed";
}

/** The status is always what the server has saved, never what we hope it will save. */
export interface Habit extends SavedHabit {
  change?: UnsavedChange;
}

export type Today =
  | { state: "loading" }
  | { state: "failed" }
  | {
      state: "ready";
      date: string;
      habits: Habit[];
      /** The list couldn't be loaded again, so it can be old. */
      outdated: boolean;
    };

/** Takes over a new answer. Unsaved changes stay, unless they belong to another day. */
export function withAnswer(old: Today, { date, habits }: TodayAnswer): Today {
  const sameDay = old.state === "ready" && old.date === date;
  const changes = new Map(
    sameDay ? old.habits.map((habit) => [habit.id, habit.change]) : [],
  );
  return {
    state: "ready",
    outdated: false,
    date,
    habits: habits.map((habit) => {
      const change = changes.get(habit.id);
      // A save that seemed to fail can have worked after all.
      const settled = change?.state === "failed" && change.to === habit.status;
      return { ...habit, change: settled ? undefined : change };
    }),
  };
}

/** Keeps a list that is already shown, but marks it as possibly old. */
export function withFailedLoad(old: Today): Today {
  return old.state === "ready"
    ? { ...old, outdated: true }
    : { state: "failed" };
}

/** Adds a new habit to the list if it belongs there and isn't there yet. */
export function withAdded(
  old: Today,
  { id, firstDay }: AddedHabit,
  { requestId, name }: NewHabit,
): Today {
  if (old.state !== "ready" || firstDay !== old.date) return old;
  if (old.habits.some((habit) => habit.id === id)) return old;
  return {
    ...old,
    habits: [...old.habits, { id, requestId, name, status: "open" }],
  };
}
