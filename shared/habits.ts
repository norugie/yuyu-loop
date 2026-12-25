import { z } from "zod";

/** A calendar day, such as "2026-12-24". It has no time and no time zone. */
export const calendarDate = z.iso
  .date()
  // PostgreSQL has no year 0.
  .refine((date) => date >= "0001-01-01");

/** A month, such as "2026-12" */
export const calendarMonth = z
  .string()
  .regex(/^\d{4}-\d{2}$/)
  .refine((month) => calendarDate.safeParse(`${month}-01`).success);

const maxNameLength = 100;

export const habitName = z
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

const jsonObject = <T extends z.ZodRawShape>(shape: T) =>
  z.object(shape, "Send a JSON object.");

/** What the form for a habit fills in */
export const habitDetails = jsonObject({
  name: habitName,
  weekdays: habitWeekdays,
});
export type HabitDetails = z.infer<typeof habitDetails>;

export const newHabit = jsonObject({
  ...habitDetails.shape,
  /** Sending the same id again never adds a second habit (AC1.9). */
  requestId: z.uuid("The request id isn't valid."),
});
export type NewHabit = z.infer<typeof newHabit>;

// Each change has its own address and can be repeated without harm.
export const nameChange = jsonObject({ name: habitName });
export const weekdaysChange = jsonObject({ weekdays: habitWeekdays });
export const archivedChange = jsonObject({
  archived: z.boolean("Say true or false for archived."),
});

const checkInStatus = z.enum(
  ["done", "skipped"],
  "Say done or skipped for the status.",
);
/** What a check-in can say. A day without one is open. */
export type CheckInStatus = z.infer<typeof checkInStatus>;
export const checkInChange = jsonObject({ status: checkInStatus });

export const addedHabit = z.object({
  id: z.int(),
  /** The first day it is due, today or later */
  firstDay: calendarDate,
});
export type AddedHabit = z.infer<typeof addedHabit>;

const habitStatus = z.enum(["open", ...checkInStatus.options]);
export type HabitStatus = z.infer<typeof habitStatus>;

/** Its numbers up to today. PRD.md, F3, says how they are counted. */
const habitProgress = z.object({
  /** Days done in a row */
  streak: z.int().min(0),
  longest: z.int().min(0),
  /** Out of the counted days in the last 30. None if there are no such days. */
  last30: z
    .object({ done: z.int().min(0), counted: z.int().min(1) })
    .nullable(),
});
export type HabitProgress = z.infer<typeof habitProgress>;

const savedHabit = z.object({
  id: z.int(),
  /** What it was added with. Habits from before this existed have none. */
  requestId: z.uuid().nullable(),
  name: z.string(),
  /** The days it is for, on the day that was asked for */
  weekdays: z.array(z.int().min(0).max(6)),
  /** None on a past day, or when it isn't known */
  progress: habitProgress.nullable(),
});
export type SavedHabit = z.infer<typeof savedHabit>;

const listedHabit = savedHabit.extend({
  /** The status on the day that was asked for */
  status: habitStatus,
});
export type ListedHabit = z.infer<typeof listedHabit>;

/** One day, up to today */
export const dayAnswer = z.object({
  /** The day this is about */
  date: calendarDate,
  today: calendarDate,
  /** The day the first habit started. None while there are no habits. */
  firstDay: calendarDate.nullable(),
  /** Due that day, or checked in that day */
  habits: z.array(listedHabit),
  notDue: z.array(savedHabit),
  archived: z.array(savedHabit),
});
export type DayAnswer = z.infer<typeof dayAnswer>;

const dayState = z.enum([
  ...checkInStatus.options,
  /** Due before today, without a check-in */
  "missed",
  /** Due today, without a check-in so far */
  "open",
  /** Also while it was archived, and before it started */
  "notDue",
  "future",
]);
export type DayState = z.infer<typeof dayState>;

/** One habit's month, and its numbers up to today */
export const monthAnswer = z.object({
  month: calendarMonth,
  /** The day the habit started */
  firstDay: calendarDate,
  /** Every day of the month, in order */
  days: z.array(z.object({ date: calendarDate, state: dayState })),
  progress: habitProgress,
});
export type MonthAnswer = z.infer<typeof monthAnswer>;
