import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

const migrationsFolder = fileURLToPath(
  new URL("../../drizzle", import.meta.url),
);

/** Applies the migrations that this database doesn't have yet. */
export async function applyMigrations(url: string): Promise<void> {
  // No query timeout here: a migration may take longer than a normal query.
  const pool = new Pool({ connectionString: url, max: 1 });
  try {
    await migrate(drizzle({ client: pool }), { migrationsFolder });
  } finally {
    await pool.end();
  }
}
