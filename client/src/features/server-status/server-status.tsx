import { type RefObject, useCallback, useEffect, useState } from "react";
import { TemporaryButton } from "@/components/temporary-button";
import { healthAnswer } from "../../../../shared/health";

const messages = {
  checking: "Checking…",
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
  /** What couldn't be loaded, if that isn't everything */
  missing?: string | undefined;
  /** Stays in view while the page scrolls, without moving anything on it */
  floating?: boolean;
}

/**
 * Says why something couldn't be loaded. Show it only when that happens.
 * onRetry loads it again and sends what couldn't be saved, after which this either goes away or checks again.
 */
export function ServerStatus(props: Props) {
  const { onRetry, focusAfter, missing, floating } = props;
  const [status, setStatus] = useState<Status>("checking");
  const check = useCallback(async () => setStatus(await findProblem()), []);

  // When something else goes missing, the reason can be another one.
  useEffect(() => {
    void check();
  }, [check, missing]);

  const retry = async () => {
    if (status === "retrying") return;
    setStatus("retrying");
    await onRetry();
    await check();
  };

  const checking = status === "checking";
  const message =
    status === "otherProblem" && missing
      ? `Couldn't load ${missing}.`
      : messages[status];
  return (
    <div
      data-floating={floating || undefined}
      className={`flex min-h-11 items-center gap-x-2 ${
        floating
          ? "sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 mt-6 w-fit rounded-lg border-2 border-input bg-card py-1 pr-1 pl-4 text-card-foreground lg:bottom-4"
          : ""
      }`}
    >
      <p role="status" className="font-medium text-destructive">
        {!checking && message}
      </p>
      {checking ? (
        <span className="late text-muted-foreground">{message}</span>
      ) : (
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
