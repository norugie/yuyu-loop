import { type RefObject, useCallback, useEffect, useState } from "react";
import { TemporaryButton } from "@/components/temporary-button";
import { healthAnswer } from "../../../../shared/health";

const messages = {
  checking: "",
  retrying: "Checking…",
  databaseDown: "The database isn't responding.",
  unreachable: "Can't reach the server.",
  otherProblem: "Something went wrong on the server.",
};

type Status = keyof typeof messages;

async function findProblem(): Promise<Status> {
  try {
    const res = await fetch("/api/health", {
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) return "otherProblem";
    // Something else can answer for a server that is down, so check who it was.
    const { status } = healthAnswer.parse(await res.json());
    return status === "database not responding"
      ? "databaseDown"
      : "unreachable";
  } catch {
    return "unreachable";
  }
}

interface Props {
  onRetry: () => Promise<void>;
  /** Takes the focus over when this goes away */
  focusAfter: RefObject<HTMLElement | null>;
}

/**
 * Says why something couldn't be loaded. Show it only when that happens.
 * onRetry loads it again, after which this either goes away or checks again.
 */
export function ServerStatus({ onRetry, focusAfter }: Props) {
  const [status, setStatus] = useState<Status>("checking");
  const check = useCallback(async () => setStatus(await findProblem()), []);

  useEffect(() => {
    void check();
  }, [check]);

  const retry = async () => {
    if (status === "retrying") return;
    setStatus("retrying");
    await onRetry();
    await check();
  };

  const message = messages[status];
  return (
    <div className="flex flex-wrap items-center gap-x-2">
      <p role="status" className="font-medium text-destructive">
        {message}
      </p>
      {message && (
        <TemporaryButton
          focusAfter={focusAfter}
          variant="ghost"
          aria-disabled={status === "retrying"}
          onClick={retry}
        >
          Try again
        </TemporaryButton>
      )}
    </div>
  );
}
