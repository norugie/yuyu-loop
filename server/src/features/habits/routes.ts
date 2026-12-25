import { type RequestHandler, type Response, Router } from "express";
import { z } from "zod";
import {
  type AddedHabit,
  archivedChange,
  calendarDate,
  nameChange,
  newHabit,
  type TodayAnswer,
  weekdaysChange,
} from "../../../../shared/habits.ts";
import { firstDayOf } from "../../../../shared/weekdays.ts";
import type { Database } from "../../db/connection.ts";
import {
  addHabit,
  changeSchedule,
  listDay,
  markDone,
  type Outcome,
  removeCheckIn,
  renameHabit,
} from "./habits.ts";

const largestId = 2 ** 31 - 1; // PostgreSQL's integer
const habitPath = z.object({
  id: z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.int().min(1).max(largestId)),
});
const habitDayPath = habitPath.extend({ date: calendarDate });
const noBody = z.unknown();

const refusals: Record<Exclude<Outcome, "saved">, [number, string]> = {
  unknown: [404, "There is no such habit."],
  "not due": [409, "The habit isn't due on that day."],
};

// The messages in shared/ are our own and never quote what was sent.
const firstMessage = (error: z.ZodError) =>
  error.issues[0]?.message ?? "Not valid.";

/** `today` gives the current day in the configured time zone. */
export function habitRoutes(db: Database, today: () => string): Router {
  const router = Router();

  router.get("/api/today", async (_req, res: Response<TodayAnswer>) => {
    res.json(await listDay(db, today()));
  });

  router.post(
    "/api/habits",
    async (req, res: Response<AddedHabit | { error: string }>) => {
      const body = newHabit.safeParse(req.body);
      if (!body.success) {
        res.status(400).json({ error: firstMessage(body.error) });
        return;
      }
      const date = today();
      res.status(201).json({
        id: await addHabit(db, body.data, date),
        firstDay: firstDayOf(body.data.weekdays, date),
      });
    },
  );

  /** Checks the address and the body, then saves a change to one habit. */
  const change =
    <P extends { id: number; date?: string }, B>(
      pathSchema: z.ZodType<P>,
      bodySchema: z.ZodType<B>,
      save: (db: Database, path: P, body: B) => Promise<Outcome>,
    ): RequestHandler =>
    async (req, res) => {
      const refuse = (status: number, error: string) => {
        res.status(status).json({ error });
      };
      const path = pathSchema.safeParse(req.params);
      if (!path.success) {
        return refuse(400, "The habit or the date isn't valid.");
      }
      const body = bodySchema.safeParse(req.body);
      if (!body.success) return refuse(400, firstMessage(body.error));
      // The page may still show yesterday. Saving would change a day Youmu
      // didn't mean, so the page has to load the new day first.
      const { date } = path.data;
      if (date !== undefined && date !== today()) {
        return refuse(409, "That date isn't today.");
      }
      const outcome = await save(db, path.data, body.data);
      if (outcome === "saved") res.status(204).end();
      else refuse(...refusals[outcome]);
    };

  router
    .route("/api/habits/:id/check-ins/:date")
    .put(change(habitDayPath, noBody, markDone))
    .delete(change(habitDayPath, noBody, removeCheckIn));
  router.put(
    "/api/habits/:id/name",
    change(habitPath, nameChange, renameHabit),
  );
  router.put(
    "/api/habits/:id/weekdays/:date",
    change(habitDayPath, weekdaysChange, changeSchedule),
  );
  router.put(
    "/api/habits/:id/archived/:date",
    change(habitDayPath, archivedChange, changeSchedule),
  );
  return router;
}
