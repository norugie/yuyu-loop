import { useCallback, useEffect, useState } from "react";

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

  const check = useCallback(async () => {
    setStatus("checking");
    setStatus((await isServerReachable()) ? "reachable" : "unreachable");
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
