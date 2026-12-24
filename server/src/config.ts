import { z } from "zod";

const settings = z.object({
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
