import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import type { Logger } from "pino";
import { errorCode } from "./errors.ts";

const connectTimeoutMs = 1000;
const queryTimeoutMs = 1000;

export type Database = ReturnType<typeof createDatabase>;

/** Connects on the first query, so the server can start while the database is down. */
export function createDatabase(url: string, logger: Logger) {
  const pool = new Pool({
    connectionString: url,
    connectionTimeoutMillis: connectTimeoutMs,
    // The first limit makes PostgreSQL give up, the second makes us stop waiting.
    statement_timeout: queryTimeoutMs,
    query_timeout: queryTimeoutMs,
  });

  // Without a listener, losing an idle connection would crash Node.
  pool.on("error", (error) => {
    logger.error({ code: errorCode(error) }, "database connection lost");
  });
  return drizzle({ client: pool });
}
