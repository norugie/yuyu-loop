import { randomUUID } from "node:crypto";
import type { ErrorRequestHandler, RequestHandler } from "express";
import { type DestinationStream, type Logger, pino } from "pino";
import type { Config } from "./config.ts";
import { describeDatabaseError } from "./db/errors.ts";

export function createLogger(
  level: Config["LOG_LEVEL"],
  stream?: DestinationStream,
): Logger {
  return pino(
    { level, base: null, timestamp: pino.stdTimeFunctions.isoTime },
    stream,
  );
}

/** Gives each request an id and writes one log line when it ends (AC15.1). */
export function logRequests(logger: Logger): RequestHandler {
  return (req, res, next) => {
    const start = performance.now();
    const requestId = randomUUID();
    res.locals.requestId = requestId;
    res.set("X-Request-Id", requestId);

    // "close" fires once, both after a full response and when the client leaves early.
    res.on("close", () => {
      const route: unknown = req.route?.path;
      logger.info(
        {
          requestId,
          method: req.method,
          // The route pattern, never the URL: a URL can hold personal data.
          route: typeof route === "string" ? route : "unmatched",
          // 499 is the usual code for "the client left before the answer".
          status: res.writableFinished ? res.statusCode : 499,
          durationMs: Math.round(performance.now() - start),
        },
        "request",
      );
    });
    next();
  };
}

/** Logs an error with its request id and hides the details from the browser (AC15.2). */
export function handleErrors(logger: Logger): ErrorRequestHandler {
  // Express recognises an error handler by its four parameters.
  return (error: unknown, _req, res, _next) => {
    const { requestId } = res.locals;
    const status = clientErrorStatus(error);

    if (status) {
      // Only the status: these errors quote the request body or URL in their message.
      logger.warn({ requestId, status }, "request rejected");
    } else {
      logger.error({ requestId, ...describe(error) }, "unexpected error");
    }

    if (res.headersSent) {
      res.destroy();
      return;
    }
    res.status(status ?? 500).json({
      error: status
        ? "The request couldn't be read."
        : "Something went wrong on the server.",
      requestId,
    });
  };
}

/** Express and its body parser put a 4xx status on errors caused by the request. */
function clientErrorStatus(error: unknown): number | undefined {
  if (!(error instanceof Error) || !("status" in error)) return undefined;
  const { status } = error;
  return typeof status === "number" && status >= 400 && status < 500
    ? status
    : undefined;
}

/** Picks fields by name, because errors can carry extra data such as the request body. */
function describe(error: unknown) {
  const databaseError = describeDatabaseError(error);
  if (databaseError) return databaseError;
  return error instanceof Error
    ? { error: error.name, stack: error.stack }
    : { error: `thrown ${typeof error}` };
}
