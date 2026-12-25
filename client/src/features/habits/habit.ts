import type {
  AddedHabit,
  HabitDetails,
  HabitStatus,
  ListedHabit,
  NewHabit,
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
export interface Habit extends ListedHabit {
  change?: UnsavedChange;
}

/** What can be changed about a habit. Only what is given changes. */
export type HabitChange = Partial<HabitDetails & { archived: boolean }>;

export type Today = { state: "loading" } | { state: "failed" } | ReadyToday;

export interface ReadyToday extends TodayAnswer {
  state: "ready";
  habits: Habit[];
  /** The list couldn't be loaded again, so it can be old. */
  outdated: boolean;
}

/** Takes over a new answer. Unsaved changes stay, unless they belong to another day. */
export function withAnswer(old: Today, answer: TodayAnswer): Today {
  const { date, habits } = answer;
  const sameDay = old.state === "ready" && old.date === date;
  const changes = new Map(
    sameDay ? old.habits.map((habit) => [habit.id, habit.change]) : [],
  );
  return {
    state: "ready",
    outdated: false,
    ...answer,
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

/** Whether an answer shows that a change was saved */
export function shows(
  { habits, notDue, archived }: TodayAnswer,
  id: number,
  change: HabitChange,
): boolean {
  const isHabit = (habit: { id: number }) => habit.id === id;
  const inArchive = archived.find(isHabit);
  const habit = inArchive ?? [...habits, ...notDue].find(isHabit);
  if (!habit) return false;
  const now = { ...habit, archived: inArchive !== undefined };
  const { name, weekdays, archived: archive } = { ...now, ...change };
  return (
    now.name === name &&
    now.weekdays.join() === weekdays.join() &&
    now.archived === archive
  );
}

export function withName(old: Today, id: number, name: string): Today {
  if (old.state !== "ready") return old;
  const rename = <T extends { id: number; name: string }>(list: T[]) =>
    list.map((habit) => (habit.id === id ? { ...habit, name } : habit));
  return {
    ...old,
    habits: rename(old.habits),
    notDue: rename(old.notDue),
    archived: rename(old.archived),
  };
}

/** Adds a new habit to the list it belongs in, if it isn't there yet. */
export function withAdded(
  old: Today,
  { id, firstDay }: AddedHabit,
  { requestId, name, weekdays }: NewHabit,
): Today {
  if (old.state !== "ready") return old;
  if ([...old.habits, ...old.notDue].some((habit) => habit.id === id)) {
    return old;
  }
  const habit = { id, requestId, name, weekdays };
  return firstDay === old.date
    ? { ...old, habits: [...old.habits, { ...habit, status: "open" }] }
    : { ...old, notDue: [...old.notDue, habit] };
}
