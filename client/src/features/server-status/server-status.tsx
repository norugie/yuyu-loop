import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { HealthResponse } from "../../../../shared/health";

// Nothing is shown during the first check or while all is well.
const messages = {
  checking: "",
  reachable: "",
  retrying: "Checking…",
  databaseDown: "The database isn't responding.",
  unreachable: "Can't reach the server.",
};

type Status = keyof typeof messages;

async function checkServer(): Promise<Status> {
  try {
    const res = await fetch("/api/health", {
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) return "reachable";
    // Something else can answer for a server that is down, so check who it was.
    const { status }: HealthResponse = await res.json();
    return status === "database not responding"
      ? "databaseDown"
      : "unreachable";
  } catch {
    return "unreachable";
  }
}

export function ServerStatus() {
  const [status, setStatus] = useState<Status>("checking");
  const latestCheck = useRef(0);
  const area = useRef<HTMLDivElement>(null);

  const check = useCallback(async () => {
    latestCheck.current += 1;
    const thisCheck = latestCheck.current;
    const result = await checkServer();
    // A slow older check must not overwrite the answer of a newer one.
    if (thisCheck !== latestCheck.current) return;
    // The button is about to go: keep the keyboard's place on the page.
    if (
      result === "reachable" &&
      area.current?.contains(document.activeElement)
    ) {
      area.current.focus();
    }
    setStatus(result);
  }, []);

  useEffect(() => {
    void check();
  }, [check]);

  const retry = () => {
    if (status === "retrying") return;
    setStatus("retrying");
    void check();
  };

  const message = messages[status];
  return (
    // Takes focus only from the code above, so it needs no focus ring.
    <div
      ref={area}
      tabIndex={-1}
      className="flex flex-wrap items-center gap-x-2 outline-none"
    >
      <p role="status" className="font-medium text-destructive">
        {message}
      </p>
      {message && (
        <Button
          variant="ghost"
          aria-disabled={status === "retrying"}
          onClick={retry}
        >
          Try again
        </Button>
      )}
    </div>
  );
}
