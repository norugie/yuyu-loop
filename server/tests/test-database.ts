import { sql } from "drizzle-orm";
import { Client } from "pg";
import { createDatabase, type Database } from "../src/db/connection.ts";
import { applyMigrations } from "../src/db/migrate.ts";
import {
  checkIns,
  dailyNumbers,
  dailyTargets,
  goals,
  habitSchedules,
  habits,
} from "../src/db/schema.ts";
import { createLogger } from "../src/logging.ts";

/** Returns the url only if it is safe to empty that database. Never shows the url. */
export function checkedTestUrl(url: string | undefined): string {
  if (!url) {
    throw new Error("Set TEST_DATABASE_URL in .env to run the tests.");
  }
  if (!databaseName(url)?.endsWith("_test")) {
    throw new Error(
      "Refusing to run: the tests empty the TEST_DATABASE_URL database, so its name must end in _test.",
    );
  }
  return url;
}

// Asks pg which database it would use. This doesn't connect.
function databaseName(url: string): string | undefined {
  try {
    return new Client({ connectionString: url }).database;
  } catch {
    return undefined;
  }
}

/** Removes every table from the test database. Returns its url. */
export async function emptyTestDatabase(): Promise<string> {
  const url = checkedTestUrl(process.env.TEST_DATABASE_URL);
  const client = new Client({ connectionString: url });
  await client.connect();
  await client.query(
    "drop schema if exists drizzle cascade; drop schema public cascade; create schema public",
  );
  await client.end();
  return url;
}

/** Empties the test database completely, then builds it with the real migrations. */
export async function createTestDatabase(): Promise<Database> {
  const url = await emptyTestDatabase();
  await applyMigrations(url);
  return createDatabase(url, createLogger("silent"));
}

export async function clearTables(db: Database): Promise<void> {
  // Not `truncate`: that makes new files on disk each time, which now and then
  // takes longer than the app lets a query take.
  await db.delete(checkIns);
  await db.delete(habitSchedules);
  await db.delete(habits);
  await db.delete(goals);
  await db.delete(dailyNumbers);
  await db.delete(dailyTargets);
  await db.execute(
    sql`select setval(pg_get_serial_sequence(name, 'id'), 1, false)
      from unnest(array['goals', 'habits', 'check_ins']) as name`,
  );
}
