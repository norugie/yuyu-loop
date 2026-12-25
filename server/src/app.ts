import express, { type Express, type Router } from "express";
import type { Logger } from "pino";
import type { Database } from "./db/connection.ts";
import { healthRoutes } from "./features/health/index.ts";
import { handleErrors, logRequests } from "./logging.ts";

/**
 * Builds the app without opening a port, so tests can use it directly.
 * extraRoutes lets tests add routes that misbehave on purpose.
 * Routes use their full path ("/api/health"), because that is what gets logged.
 */
export function createApp(
  logger: Logger,
  db: Database,
  extraRoutes: Router[] = [],
): Express {
  const app = express();
  app.disable("x-powered-by");
  app.use(logRequests(logger));
  app.use(express.json());
  app.use(healthRoutes(db, logger), ...extraRoutes);
  app.use(handleErrors(logger));
  return app;
}
