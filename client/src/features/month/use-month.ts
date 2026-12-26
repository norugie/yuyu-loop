import { useEffect, useRef, useState } from "react";
import {
  type DayTotal,
  type MonthAnswer,
  monthAnswer,
} from "../../../../shared/month";

async function fetchMonth(month: string): Promise<MonthAnswer> {
  const res = await fetch(`/api/months/${month}`, {
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error(`answer ${res.status}`);
  return monthAnswer.parse(await res.json());
}

/** Loads the month again whenever `loads` changes. Until it is there, there is no result. */
export function useMonth(month: string | undefined, loads: number) {
  const [result, setResult] = useState<{
    month: string;
    days: DayTotal[] | "failed";
  }>();
  const asked = useRef("");

  useEffect(() => {
    const request = `${month}, load ${loads}`;
    // React runs this again when a hidden page is shown.
    if (!month || asked.current === request) return;
    asked.current = request;
    const show = (days: DayTotal[] | "failed") => {
      // Answers can arrive in another order than they were asked for.
      if (asked.current === request) setResult({ month, days });
    };
    fetchMonth(month).then(
      ({ days }) => show(days),
      () => show("failed"),
    );
  }, [month, loads]);

  return result && result.month === month ? result.days : undefined;
}
