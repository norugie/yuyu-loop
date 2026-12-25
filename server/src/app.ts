import express, { type Express, type Router } from "express";
import type { Logger } from "pino";
import type { Database } from "./db/connection.ts";
import { habitRoutes } from "./features/habits/index.ts";
import { healthRoutes } from "./features/health/index.ts";
import { monthRoutes } from "./features/month/index.ts";
import { numberRoutes } from "./features/numbers/index.ts";
import { handleErrors, logRequests } from "./logging.ts";

/**
 * Builds the app without opening a port, so tests can use it directly.
 * `today` gives the current day, so tests can choose it.
 * extraRoutes lets tests add routes that misbehave on purpose.
 * Routes use their full path ("/api/health"), because that is what gets logged.
 */
export function createApp(
  logger: Logger,
  db: Database,
  today: () => string,
  extraRoutes: Router[] = [],
): Express {
  const app = express();
  app.disable("x-powered-by");
  app.use(logRequests(logger));
  app.use(express.json());
  app.use(
    healthRoutes(db, logger),
    habitRoutes(db, today),
    monthRoutes(db, today),
    numberRoutes(db, today),
    ...extraRoutes,
  );
  app.use(handleErrors(logger));
  return app;
}
