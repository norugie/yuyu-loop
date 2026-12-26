import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";
import { defineConfig } from "vitest/config";

// Tests get only the test database from .env, never the development one.
const envFile = new URL(".env", import.meta.url);
const local = existsSync(envFile)
  ? parseEnv(readFileSync(envFile, "utf8"))
  : {};

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("client/src", import.meta.url)) },
  },
  test: {
    include: ["{client,server,shared}/**/*.test.{ts,tsx}"],
    setupFiles: "client/src/test-setup.ts",
    env: {
      TEST_DATABASE_URL:
        process.env.TEST_DATABASE_URL ?? local.TEST_DATABASE_URL ?? "",
    },
    // The test files share one database, so they take turns.
    fileParallelism: false,
  },
});
