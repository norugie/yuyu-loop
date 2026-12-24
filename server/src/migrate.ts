import { readConfig } from "./config.ts";
import { applyMigrations } from "./db/migrate.ts";

await applyMigrations(readConfig().DATABASE_URL);
console.log("The database is up to date.");
