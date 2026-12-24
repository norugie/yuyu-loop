import { useCallback, useEffect, useRef, useState } from "react";

const messages = {
  checking: "Checking the server…",
  reachable: "The server is reachable.",
  unreachable: "Can't reach the server.",
};

async function isServerReachable(): Promise<boolean> {
  try {
    const res = await fetch("/api/health", {
      signal: AbortSignal.timeout(5000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function App() {
  const [status, setStatus] = useState<keyof typeof messages>("checking");

  const latestCheck = useRef(0);

  const check = useCallback(async () => {
    latestCheck.current += 1;
    const thisCheck = latestCheck.current;
    setStatus("checking");
    const reachable = await isServerReachable();
    // A slow older check must not overwrite the answer of a newer one.
    if (thisCheck !== latestCheck.current) return;
    setStatus(reachable ? "reachable" : "unreachable");
  }, []);

  useEffect(() => {
    void check();
  }, [check]);

  return (
    <main>
      <h1>YuyuLoop</h1>
      <p role="status">{messages[status]}</p>
      <button type="button" onClick={check}>
        {status === "unreachable" ? "Try again" : "Check again"}
      </button>
    </main>
  );
}
