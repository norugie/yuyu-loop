import { type RequestHandler, type Response, Router } from "express";
import { z } from "zod";
import {
  calendarDate,
  newHabit,
  type SavedHabit,
  type TodayAnswer,
} from "../../../../shared/habits.ts";
import type { Database } from "../../db/connection.ts";
import {
  addDaily,
  isActive,
  listDue,
  markDone,
  removeCheckIn,
} from "./habits.ts";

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
    res.json({ date, habits: await listDue(db, date) });
  });

  router.post(
    "/api/habits",
    async (req, res: Response<SavedHabit | { error: string }>) => {
      const body = newHabit.safeParse(req.body);
      if (!body.success) {
        // These messages are our own and never quote what was sent.
        const error = body.error.issues[0]?.message ?? "Not valid.";
        res.status(400).json({ error });
        return;
      }
      res.status(201).json(await addDaily(db, body.data.name, today()));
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
      if (!(await isActive(db, id))) {
        res.status(404).json({ error: "There is no such habit." });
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
