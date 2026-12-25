import { z } from "zod";
import { calendarDate } from "./habits.ts";

/** A month, such as "2026-12" */
export const calendarMonth = z
  .string()
  .regex(/^\d{4}-\d{2}$/)
  .refine((month) => calendarDate.safeParse(`${month}-01`).success);

/** How much of a day was done. Nothing counts on a day without anything due. */
const dayTotal = z
  .object({
    date: calendarDate,
    done: z.int().min(0),
    counted: z.int().min(0),
  })
  .refine(({ done, counted }) => done <= counted);
export type DayTotal = z.infer<typeof dayTotal>;

export const monthAnswer = z.object({
  month: calendarMonth,
  /** In order, and only up to today */
  days: z.array(dayTotal),
});
export type MonthAnswer = z.infer<typeof monthAnswer>;
