export type HabitStatus = "open" | "done" | "skipped";

/** A change that isn't saved. It keeps its target, so "Try again" repeats the right one. */
interface UnsavedChange {
  to: HabitStatus;
  state: "saving" | "failed";
}

export interface Habit {
  id: number;
  name: string;
  /** What is saved for today */
  status: HabitStatus;
  change?: UnsavedChange;
  /** The short text beside the name, and the rest of it for screen readers */
  progress?: { short: string; rest: string };
}
