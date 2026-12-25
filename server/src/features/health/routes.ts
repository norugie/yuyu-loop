import { sql } from "drizzle-orm";
import { type Response, Router } from "express";
import type { Logger } from "pino";
import type { HealthResponse } from "../../../../shared/health.ts";
import type { Database } from "../../db/connection.ts";
import { errorCode } from "../../db/errors.ts";

/** Answers 503 while the database doesn't respond (AC15.4). */
export function healthRoutes(db: Database, logger: Logger): Router {
  const router = Router();
  router.get("/api/health", async (_req, res: Response<HealthResponse>) => {
    try {
      await db.execute(sql`select 1`);
      res.json({ status: "ok" });
    } catch (error) {
      logger.warn(
        { requestId: res.locals.requestId, code: errorCode(error) },
        "database not responding",
      );
      res.status(503).json({ status: "database not responding" });
    }
  });
  return router;
}
