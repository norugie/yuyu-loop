import { type Response, Router } from "express";
import { calendarMonth, type MonthAnswer } from "../../../../shared/month.ts";
import { daysOfMonth } from "../../../../shared/weekdays.ts";
import type { Database } from "../../db/connection.ts";
import { habitTotals } from "../habits/index.ts";
import { targetTotals } from "../numbers/index.ts";

/** `today` gives the current day in the configured time zone. */
export function monthRoutes(db: Database, today: () => string): Router {
  const router = Router();
  router.get(
    "/api/months/:month",
    async (req, res: Response<MonthAnswer | { error: string }>) => {
      const { data: month } = calendarMonth.safeParse(req.params.month);
      if (!month) {
        res.status(400).json({ error: "The month isn't valid." });
        return;
      }
      // Dates such as "2026-12-24" sort the same as text and as days.
      const now = today();
      const dates = daysOfMonth(month).filter((date) => date <= now);
      if (dates.length === 0) {
        res.status(409).json({ error: "That month hasn't come yet." });
        return;
      }
      const targets = await targetTotals(db, dates);
      const days = (await habitTotals(db, dates)).map((habits, i) => ({
        date: habits.date,
        done: habits.done + (targets[i]?.done ?? 0),
        counted: habits.counted + (targets[i]?.counted ?? 0),
      }));
      res.json({ month, days });
    },
  );
  return router;
}
