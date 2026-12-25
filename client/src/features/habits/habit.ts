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

/**
 * Shows a saved change when the list can't be loaded. The habit stays in its
 * list until then: which one it belongs in now is for the server to say.
 */
export function withChange(
  old: Today,
  id: number,
  { archived: _, ...details }: HabitChange,
): Today {
  if (old.state !== "ready") return old;
  const update = <T extends { id: number }>(list: T[]) =>
    list.map((habit) => (habit.id === id ? { ...habit, ...details } : habit));
  return {
    ...old,
    habits: update(old.habits),
    notDue: update(old.notDue),
    archived: update(old.archived),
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

/**
 * Whether sending a new habit again can only find that same habit. Once it was
 * renamed, changed or archived, the same words mean another new habit.
 */
export function canRepeat(
  today: TodayAnswer,
  requestId: string,
  details: HabitDetails,
): boolean {
  const { habits, notDue, archived } = today;
  const saved = [...habits, ...notDue, ...archived].find(
    (habit) => habit.requestId === requestId,
  );
  return !saved || shows(today, saved.id, { ...details, archived: false });
}
