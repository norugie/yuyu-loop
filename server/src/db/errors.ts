import { DrizzleQueryError } from "drizzle-orm";
import { DatabaseError } from "pg";

/**
 * Describes an error that is, or was caused by, a database error. Returns
 * undefined for any other error.
 *
 * Drizzle puts the query's values in its message, and PostgreSQL quotes values
 * in its message and detail. Those can be habit and goal names, so only fields
 * that can't hold them are returned (AC15.3).
 */
export function describeDatabaseError(error: unknown) {
  const chain = causes(error);
  const isDatabaseError = chain.some(
    (e) => e instanceof DrizzleQueryError || e instanceof DatabaseError,
  );
  if (!isDatabaseError) return undefined;

  const postgres = chain.find((e) => e instanceof DatabaseError);
  return {
    error: chain[0]?.constructor.name,
    code: errorCode(error),
    constraint: postgres?.constraint,
    table: postgres?.table,
    stack: chain[0] && stackFrames(chain[0]),
  };
}

/** The first error code in the chain, such as 23505 or ECONNREFUSED. */
export function errorCode(error: unknown): string {
  for (const e of causes(error)) {
    if ("code" in e && typeof e.code === "string") return e.code;
  }
  return "NO_CODE"; // pg's own timeouts have none
}

function causes(error: unknown): Error[] {
  const chain: Error[] = [];
  let next = error;
  while (next instanceof Error && !chain.includes(next)) {
    chain.push(next);
    next = next.cause;
  }
  return chain;
}

/** The stack without the message, which comes first and can span several lines. */
function stackFrames({ message, stack = "" }: Error): string | undefined {
  const start = stack.indexOf(message);
  if (start === -1) return undefined;
  return stack.slice(start + message.length).trim();
}
