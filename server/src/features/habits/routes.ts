import { type RequestHandler, type Response, Router } from "express";
import { z } from "zod";
import {
  type AddedHabit,
  calendarDate,
  newHabit,
  type TodayAnswer,
} from "../../../../shared/habits.ts";
import type { Database } from "../../db/connection.ts";
import {
  addHabit,
  findHabit,
  listToday,
  markDone,
  removeCheckIn,
} from "./habits.ts";
import { firstDayOf } from "./schedule.ts";

const largestId = 2 ** 31 - 1; // PostgreSQL's integer
const checkInPath = z.object({
  id: z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.int().min(1).max(largestId)),
  date: calendarDate,
});

/** `today` gives the current day in the configured time zone. */
export function habitRoutes(db: Database, today: () => string): Router {
  const router = Router();

  router.get("/api/today", async (_req, res: Response<TodayAnswer>) => {
    const date = today();
    res.json({ date, habits: await listToday(db, date) });
  });

  router.post(
    "/api/habits",
    async (req, res: Response<AddedHabit | { error: string }>) => {
      const body = newHabit.safeParse(req.body);
      if (!body.success) {
        // These messages are our own and never quote what was sent.
        const error = body.error.issues[0]?.message ?? "Not valid.";
        res.status(400).json({ error });
        return;
      }
      const date = today();
      res.status(201).json({
        id: await addHabit(db, body.data, date),
        firstDay: firstDayOf(body.data.weekdays, date),
      });
    },
  );

  /** Checks the request, then saves the change. PUT sets a check-in, DELETE removes it. */
  const changeCheckIn =
    (save: typeof markDone): RequestHandler =>
    async (req, res) => {
      const path = checkInPath.safeParse(req.params);
      if (!path.success) {
        res.status(400).json({ error: "The habit or the date isn't valid." });
        return;
      }
      const { id, date } = path.data;
      // The page may still show yesterday. Saving would put the tick on a day
      // Youmu didn't mean, so the page has to load the new day first.
      if (date !== today()) {
        res.status(409).json({ error: "That date isn't today." });
        return;
      }
      const habit = await findHabit(db, id, date);
      if (!habit) {
        res.status(404).json({ error: "There is no such habit." });
        return;
      }
      // Undoing is always fine: it can only remove what is there (AC2.9).
      if (save === markDone && !habit.listed) {
        res.status(409).json({ error: "The habit isn't due on that day." });
        return;
      }
      await save(db, id, date);
      res.status(204).end();
    };

  router
    .route("/api/habits/:id/check-ins/:date")
    .put(changeCheckIn(markDone))
    .delete(changeCheckIn(removeCheckIn));
  return router;
}
