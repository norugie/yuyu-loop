import type {
  AddedHabit,
  DayAnswer,
  HabitDetails,
  HabitStatus,
  ListedHabit,
  NewHabit,
} from "../../../../shared/habits";

/** A change that isn't saved. It keeps its target, so "Try again" repeats the right one. */
interface UnsavedChange {
  to: HabitStatus;
  state: "saving" | "failed";
}

/** The status is always what the server has saved, never what we hope it will save. */
export interface Habit extends ListedHabit {
  change?: UnsavedChange;
}

/** What can be changed about a habit. Only what is given changes. */
export type HabitChange = Partial<HabitDetails & { archived: boolean }>;

export type Day = { state: "loading" } | { state: "failed" } | ReadyDay;

export interface ReadyDay extends DayAnswer {
  state: "ready";
  habits: Habit[];
  /** The list couldn't be loaded again, so it can be old. */
  outdated: boolean;
  /** Goes up when something may have changed, so a habit's month is loaded again too. */
  loads: number;
  /** The day that was asked for, a date or "today", until it is shown */
  goingTo?: string;
}

export const isPast = ({ date, today }: ReadyDay) => date !== today;

export const hasFailed = ({ habits }: ReadyDay) =>
  habits.some(({ change }) => change?.state === "failed");

/** Which day to load again: a date, or "today" to move on with the clock. */
export function dayToReload(day: Day): string {
  if (day.state !== "ready") return "today";
  // Moving on would take away a failed change that can still be tried again.
  return isPast(day) || hasFailed(day) ? day.date : "today";
}

/** Takes over a new answer. Unsaved changes stay, unless they belong to another day. */
export function withAnswer(old: Day, answer: DayAnswer): Day {
  const { date, habits } = answer;
  const sameDay = old.state === "ready" && old.date === date;
  const changes = new Map(
    sameDay ? old.habits.map((habit) => [habit.id, habit.change]) : [],
  );
  const goingTo = old.state === "ready" ? old.goingTo : undefined;
  const arrived =
    goingTo === date || (goingTo === "today" && date === answer.today);
  return {
    state: "ready",
    outdated: false,
    loads: old.state === "ready" ? old.loads + 1 : 1,
    goingTo: arrived ? undefined : goingTo,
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
export function withFailedLoad(old: Day): Day {
  return old.state === "ready"
    ? { ...old, outdated: true, goingTo: undefined }
    : { state: "failed" };
}

/** The same after a change that was saved: a habit's month can be old now too. */
export function withFailedReload(old: Day): Day {
  const now = withFailedLoad(old);
  return now.state === "ready" ? { ...now, loads: now.loads + 1 } : now;
}

/** Whether an answer shows that a change was saved */
export function shows(
  { habits, notDue, archived }: DayAnswer,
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
  old: Day,
  id: number,
  { archived: _, ...details }: HabitChange,
): Day {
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
  old: Day,
  { id, firstDay }: AddedHabit,
  { requestId, name, weekdays }: NewHabit,
): Day {
  if (old.state !== "ready") return old;
  if ([...old.habits, ...old.notDue].some((habit) => habit.id === id)) {
    return old;
  }
  const progress = { streak: 0, longest: 0, last30: null };
  const habit = { id, requestId, name, weekdays, progress };
  return firstDay === old.date
    ? {
        ...old,
        habits: [...old.habits, { ...habit, status: "open" }],
      }
    : { ...old, notDue: [...old.notDue, habit] };
}

/**
 * Whether sending a new habit again can only find that same habit. Once it was
 * renamed, changed or archived, the same words mean another new habit.
 */
export function canRepeat(
  day: DayAnswer,
  requestId: string,
  details: HabitDetails,
): boolean {
  const { habits, notDue, archived } = day;
  const saved = [...habits, ...notDue, ...archived].find(
    (habit) => habit.requestId === requestId,
  );
  return !saved || shows(day, saved.id, { ...details, archived: false });
}
