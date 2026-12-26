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

/**
 * Loads the month again whenever `loads` changes. Until it is there, there are
 * no days, and what is shown is the result of the load before.
 */
export function useMonth(month: string | undefined, loads: number) {
  const [result, setResult] = useState<{
    month: string;
    loads: number;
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
      if (asked.current === request) setResult({ month, loads, days });
    };
    fetchMonth(month).then(
      ({ days }) => show(days),
      () => show("failed"),
    );
  }, [month, loads]);

  const shown = result?.month === month ? result : undefined;
  return { days: shown?.days, loading: shown?.loads !== loads };
}
