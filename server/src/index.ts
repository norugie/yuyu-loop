import { createApp } from "./app.ts";
import { readConfig } from "./config.ts";
import { createDatabase } from "./db/connection.ts";
import { createLogger } from "./logging.ts";
import { dayAt } from "./today.ts";

const config = readConfig();
const logger = createLogger(config.LOG_LEVEL);
const db = createDatabase(config.DATABASE_URL, logger);
const today = () => dayAt(new Date(), config.APP_TIMEZONE);

// 127.0.0.1 keeps the server off the network until the app has a login (F6).
const server = createApp(logger, db, today).listen(
  config.PORT,
  "127.0.0.1",
  (error) => {
    if (error) throw error;
    logger.info({ port: config.PORT }, "server started");
  },
);

// Let running requests finish, then close the database connections.
const stop = () => server.close(() => db.$client.end());
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
