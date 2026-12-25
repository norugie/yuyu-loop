import { createLogger } from "../src/logging.ts";

/** A real logger that keeps what it writes, so tests can read it. */
export function recordingLogger() {
  let raw = "";
  const logger = createLogger("trace", {
    write: (line) => {
      raw += line;
    },
  });
  return {
    logger,
    rawLogs: () => raw,
    logs: () =>
      raw
        .split("\n")
        .filter(Boolean)
        .map((line) => JSON.parse(line)),
  };
}
