import express, { type Express, type Router } from "express";
import type { Logger } from "pino";
import { handleErrors, logRequests } from "./logging.ts";
import { healthRoutes } from "./routes/health.ts";

/**
 * Builds the app without opening a port, so tests can use it directly.
 * Routes use their full path ("/api/health"), because that is what gets logged.
 */
export function createApp(
  logger: Logger,
  routes: Router[] = [healthRoutes],
): Express {
  const app = express();
  app.disable("x-powered-by");
  app.use(logRequests(logger));
  app.use(express.json());
  app.use(...routes);
  app.use(handleErrors(logger));
  return app;
}
