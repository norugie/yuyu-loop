import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

const messages = {
  checking: "Checking the server…",
  reachable: "The server is reachable.",
  databaseDown: "The server is reachable, but its database isn't responding.",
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
    const { status } = await res.json();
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

  const check = useCallback(async () => {
    latestCheck.current += 1;
    const thisCheck = latestCheck.current;
    setStatus("checking");
    const result = await checkServer();
    // A slow older check must not overwrite the answer of a newer one.
    if (thisCheck !== latestCheck.current) return;
    setStatus(result);
  }, []);

  useEffect(() => {
    void check();
  }, [check]);

  return (
    <div className="flex flex-wrap items-center gap-x-2 text-base">
      <p role="status">{messages[status]}</p>
      <Button variant="ghost" onClick={check}>
        {status === "unreachable" || status === "databaseDown"
          ? "Try again"
          : "Check again"}
      </Button>
    </div>
  );
}
