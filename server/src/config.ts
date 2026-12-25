import { z } from "zod";
import { dayAt } from "./today.ts";

// Without a database name, pg would quietly use another database. Without valid
// %XX codes, it would start but fail on every query.
function isCompleteDatabaseUrl(value: string): boolean {
  try {
    const { hostname, pathname, username, password } = new URL(value);
    decodeURIComponent(username + password + pathname);
    return hostname !== "" && pathname.length > 1;
  } catch {
    return false;
  }
}

// Only names of places and UTC. Offsets such as +08:00, EST and Etc/GMT+8 are
// also known to Node, but they ignore daylight saving.
function isTimeZone(value: string): boolean {
  try {
    dayAt(new Date(), value);
    return value === "UTC" || /^(?!etc\/)[a-z]+\//i.test(value);
  } catch {
    return false;
  }
}

const settings = z.object({
  APP_TIMEZONE: z.string().refine(isTimeZone),
  DATABASE_URL: z
    .url({ protocol: /^postgres(ql)?$/ })
    .refine(isCompleteDatabaseUrl),
  PORT: z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.number().min(1).max(65535)),
  LOG_LEVEL: z.enum([
    "fatal",
    "error",
    "warn",
    "info",
    "debug",
    "trace",
    "silent",
  ]),
});

export type Config = z.infer<typeof settings>;

/** Throws an error that names each bad setting, but never shows its value. */
export function loadConfig(env: Record<string, string | undefined>): Config {
  const result = settings.safeParse(env);
  if (result.success) return result.data;

  const names = new Set(
    result.error.issues.map((issue) => String(issue.path[0])),
  );
  const problems = [...names].map(
    (name) => `${name} is ${env[name] ? "not valid" : "missing"}`,
  );
  throw new Error(
    `Can't start: ${problems.join(", ")}. See .env.example for what each setting needs.`,
  );
}

export function readConfig(): Config {
  try {
    return loadConfig(process.env);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
