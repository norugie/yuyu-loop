import { type RequestHandler, type Response, Router } from "express";
import { z } from "zod";
import {
  type AddedHabit,
  archivedChange,
  calendarDate,
  calendarMonth,
  checkInChange,
  type DayAnswer,
  type MonthAnswer,
  nameChange,
  newHabit,
  weekdaysChange,
} from "../../../../shared/habits.ts";
import { firstDayOf } from "../../../../shared/weekdays.ts";
import type { Database } from "../../db/connection.ts";
import {
  addHabit,
  changeSchedule,
  listDay,
  type Outcome,
  removeCheckIn,
  renameHabit,
  saveCheckIn,
} from "./habits.ts";
import { showMonth } from "./month.ts";

const largestId = 2 ** 31 - 1; // PostgreSQL's integer
const habitPath = z.object({
  id: z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.int().min(1).max(largestId)),
});
const dayPath = z.object({ date: calendarDate });
const habitDayPath = habitPath.extend(dayPath.shape);
const habitMonthPath = habitPath.extend({ month: calendarMonth });
const noBody = z.unknown();

const refusals: Record<Exclude<Outcome, "saved">, [number, string]> = {
  unknown: [404, "There is no such habit."],
  "not due": [409, "The habit isn't due on that day."],
};

/** Says why a change can't be for that day, if so. */
type DayRule = (date: string, today: string) => string | undefined;

// Dates such as "2026-12-24" sort the same as text and as days.
const notInFuture: DayRule = (date, today) =>
  date > today ? "That day hasn't come yet." : undefined;

// The page may still show yesterday. A new schedule counts from today, so the
// page has to load the new day first.
const onlyToday: DayRule = (date, today) =>
  date !== today ? "That date isn't today." : undefined;

// The messages in shared/ are our own and never quote what was sent.
const firstMessage = (error: z.ZodError) =>
  error.issues[0]?.message ?? "Not valid.";

/** `today` gives the current day in the configured time zone. */
export function habitRoutes(db: Database, today: () => string): Router {
  const router = Router();

  router.get("/api/today", async (_req, res: Response<DayAnswer>) => {
    const date = today();
    res.json(await listDay(db, date, date));
  });

  router.get(
    "/api/days/:date",
    async (req, res: Response<DayAnswer | { error: string }>) => {
      const path = dayPath.safeParse(req.params);
      if (!path.success) {
        res.status(400).json({ error: "The date isn't valid." });
        return;
      }
      const { date } = path.data;
      const now = today();
      const problem = notInFuture(date, now);
      if (problem) res.status(409).json({ error: problem });
      else res.json(await listDay(db, date, now));
    },
  );

  router.get(
    "/api/habits/:id/months/:month",
    async (req, res: Response<MonthAnswer | { error: string }>) => {
      const refuse = (status: number, error: string) => {
        res.status(status).json({ error });
      };
      const path = habitMonthPath.safeParse(req.params);
      if (!path.success) {
        return refuse(400, "The habit or the month isn't valid.");
      }
      const now = today();
      if (path.data.month > now.slice(0, 7)) {
        return refuse(409, "That month hasn't come yet.");
      }
      const found = await showMonth(db, path.data, now);
      if (found === "unknown") refuse(...refusals.unknown);
      else if (found === "not started")
        refuse(409, "The habit hadn't started yet.");
      else res.json(found);
    },
  );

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
      dayRule: DayRule = onlyToday,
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
      const { date } = path.data;
      const problem = date && dayRule(date, today());
      if (problem) return refuse(409, problem);
      const outcome = await save(db, path.data, body.data);
      if (outcome === "saved") res.status(204).end();
      else refuse(...refusals[outcome]);
    };

  router
    .route("/api/habits/:id/check-ins/:date")
    .put(change(habitDayPath, checkInChange, saveCheckIn, notInFuture))
    .delete(change(habitDayPath, noBody, removeCheckIn, notInFuture));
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
