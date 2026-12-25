import { type Response, Router } from "express";
import type { z } from "zod";
import { calendarDate } from "../../../../shared/habits.ts";
import {
  amountChange,
  measure,
  type NumbersAnswer,
  targetChange,
} from "../../../../shared/numbers.ts";
import type { Database } from "../../db/connection.ts";
import { numbersOn, saveAmount, startTarget } from "./numbers.ts";

type Answer<T = never> = Response<T | { error: string }>;

/** Gives nothing if it isn't valid, and then the answer has been sent. */
function check<T>(schema: z.ZodType<T>, value: unknown, res: Answer) {
  const { data, error } = schema.safeParse(value);
  if (error) {
    // The messages in shared/ are our own and never quote what was sent.
    res.status(400).json({ error: error.issues[0]?.message ?? "Not valid." });
  }
  return data;
}

/** `today` gives the current day in the configured time zone. */
export function numberRoutes(db: Database, today: () => string): Router {
  const router = Router();

  function checkDay(value: unknown, res: Answer) {
    const date = check(calendarDate, value, res);
    // Dates such as "2026-12-24" sort the same as text and as days.
    if (date === undefined || date <= today()) return date;
    res.status(409).json({ error: "That day hasn't come yet." });
    return undefined;
  }

  router.get("/api/numbers/:date", async (req, res: Answer<NumbersAnswer>) => {
    const date = checkDay(req.params.date, res);
    if (date) res.json(await numbersOn(db, date));
  });

  router.put("/api/numbers/:measure/amounts/:date", async (req, res) => {
    const kind = check(measure, req.params.measure, res);
    const date = kind && checkDay(req.params.date, res);
    const body = date && check(amountChange(kind), req.body, res);
    if (!body) return;
    await saveAmount(db, { measure: kind, date, amount: body.amount });
    res.status(204).end();
  });

  // Without a date, because a target always counts from today on.
  router.put("/api/numbers/:measure/target", async (req, res) => {
    const kind = check(measure, req.params.measure, res);
    const body = kind && check(targetChange(kind), req.body, res);
    if (!body) return;
    const { target } = body;
    await startTarget(db, { measure: kind, startDate: today(), target });
    res.status(204).end();
  });
  return router;
}
