import { z } from "zod";

/** A calendar day, such as "2026-12-24". It has no time and no time zone. */
export const calendarDate = z.iso.date();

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

export const newHabit = z.object(
  { name: habitName },
  "Send the habit as a JSON object.",
);

const habitStatus = z.enum(["open", "done", "skipped"]);
export type HabitStatus = z.infer<typeof habitStatus>;

export const savedHabit = z.object({
  id: z.int(),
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
