import { z } from "zod";
import { calendarDate } from "./habits.ts";

export const measures = ["water", "steps", "focus"] as const;
export const measure = z.enum(measures, "There is no such number.");
export type Measure = z.infer<typeof measure>;

/**
 * Glasses, steps and minutes. Anything above the largest is a typing mistake.
 * The database has the same limits.
 */
export const largest: Record<Measure, number> = {
  water: 100,
  steps: 200_000,
  focus: 24 * 60,
};
const tooMuch: Record<Measure, string> = {
  water: "Keep it to 100 glasses or fewer.",
  steps: "Keep it to 200,000 steps or fewer.",
  focus: "A day has 24 hours.",
};

const wholeNumber = (kind: Measure) =>
  z.int("Type a whole number.").max(largest[kind], tooMuch[kind]);

/** A day's total. Sending the same one twice changes nothing. */
export const amountChange = (kind: Measure) =>
  z.object(
    { amount: wholeNumber(kind).min(0, "Use 0 or more.") },
    "Send a JSON object.",
  );

/** The target from today on, or null for none */
export const targetChange = (kind: Measure) =>
  z.object(
    { target: wholeNumber(kind).min(1, "Use 1 or more.").nullable() },
    "Send a JSON object.",
  );

const dayNumber = z.object({
  amount: z.int().min(0),
  /** The one that was in force on that day */
  target: z.int().min(1).nullable(),
});
export type DayNumber = z.infer<typeof dayNumber>;

export const numbersAnswer = z.object({
  date: calendarDate,
  numbers: z.record(measure, dayNumber),
});
export type NumbersAnswer = z.infer<typeof numbersAnswer>;
