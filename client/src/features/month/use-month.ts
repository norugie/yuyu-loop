import { useEffect, useState } from "react";
import { type MonthAnswer, monthAnswer } from "../../../../shared/month";

async function fetchMonth(month: string): Promise<MonthAnswer> {
  const res = await fetch(`/api/months/${month}`, {
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error(`answer ${res.status}`);
  return monthAnswer.parse(await res.json());
}

/** Loads the month again whenever `loads` changes. */
export function useMonth(month: string, loads: number) {
  const [answer, setAnswer] = useState<MonthAnswer>();
  const [failed, setFailed] = useState(false);

  // `loads` only says when to load again.
  useEffect(() => {
    let current = true;
    const show = (loaded?: MonthAnswer) => {
      // Answers can arrive in another order than they were asked for.
      if (!current) return;
      setAnswer(loaded);
      setFailed(!loaded);
    };
    fetchMonth(month).then(show, () => show());
    return () => {
      current = false;
    };
  }, [month, loads]);

  const isShown = answer?.month === month;
  return { days: isShown ? answer.days : [], failed };
}
