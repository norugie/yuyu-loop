import { z } from "zod";

/** A calendar day, such as "2026-12-24". It has no time and no time zone. */
export const calendarDate = z.iso.date();

const maxNameLength = 100;

const habitName = z
  .string("Give the habit a name first.")
  .trim()
  .min(1, "Give the habit a name first.")
  .max(maxNameLength, `Keep the name to ${maxNameLength} characters or fewer.`)
  // Refuses control characters, which PostgreSQL can't always store, and names
  // made only of characters that can't be seen.
  .regex(
    /^(?=.*[^\p{C}\p{Z}])[^\p{Cc}\p{Cs}]*$/u,
    "Use letters, numbers or symbols in the name.",
  );

/** The days a habit is for, from 0 (Sunday) to 6 (Saturday), in that order */
const habitWeekdays = z
  .array(
    z.literal([0, 1, 2, 3, 4, 5, 6], "The days must be numbers from 0 to 6."),
    "Pick at least one day.",
  )
  .min(1, "Pick at least one day.")
  .refine(
    (days) => new Set(days).size === days.length,
    "Send each day only once.",
  )
  .transform((days) => days.toSorted());
export type Weekday = z.infer<typeof habitWeekdays>[number];

export const newHabit = z.object(
  {
    /** Sending the same id again never adds a second habit (AC1.9). */
    requestId: z.uuid("The request id isn't valid."),
    name: habitName,
    weekdays: habitWeekdays,
  },
  "Send the habit as a JSON object.",
);
export type NewHabit = z.infer<typeof newHabit>;

export const addedHabit = z.object({
  id: z.int(),
  /** The first day it is due, today or later */
  firstDay: calendarDate,
});
export type AddedHabit = z.infer<typeof addedHabit>;

const habitStatus = z.enum(["open", "done", "skipped"]);
export type HabitStatus = z.infer<typeof habitStatus>;

const savedHabit = z.object({
  id: z.int(),
  /** What it was added with. Habits from before this existed have none. */
  requestId: z.uuid().nullable(),
  name: z.string(),
  /** The status on the day that was asked for */
  status: habitStatus,
});
export type SavedHabit = z.infer<typeof savedHabit>;

export const todayAnswer = z.object({
  date: calendarDate,
  habits: z.array(savedHabit),
});
export type TodayAnswer = z.infer<typeof todayAnswer>;
