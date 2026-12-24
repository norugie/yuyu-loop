import { useCallback, useEffect, useRef, useState } from "react";
import { fetchToday, saveHabit, saveStatus } from "./api";
import { type Habit, type NewStatus, type Today, withAnswer } from "./habit";

/** Today's habits, and the ways to change them. */
export function useToday() {
  const [today, setToday] = useState<Today>({ state: "loading" });

  // Requests go one at a time, in the order of the clicks. That way an old
  // answer can never arrive after a newer one and undo it. Jobs never throw.
  const lastJob = useRef<Promise<unknown>>(Promise.resolve());
  const inTurn = useCallback(<T>(job: () => Promise<T>): Promise<T> => {
    const result = lastJob.current.then(job);
    lastJob.current = result;
    return result;
  }, []);

  /** Says whether it worked. If it didn't, a list that is already shown stays. */
  const load = useCallback(async (): Promise<boolean> => {
    try {
      const answer = await fetchToday();
      setToday((old) => withAnswer(old, answer));
      return true;
    } catch {
      setToday((old) => (old.state === "ready" ? old : { state: "failed" }));
      return false;
    }
  }, []);
  const reload = useCallback(() => inTurn(load), [inTurn, load]);

  useEffect(() => {
    // The day may have changed while the tab was in the background.
    const onVisible = () => {
      if (document.visibilityState === "visible") void reload();
    };
    void reload();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [reload]);

  /** Says whether the habit was saved. */
  const add = (name: string): Promise<boolean> =>
    inTurn(async () => {
      try {
        const habit = await saveHabit(name);
        setToday((now) =>
          now.state === "ready"
            ? { ...now, habits: [...now.habits, habit] }
            : now,
        );
        return true;
      } catch {
        return false;
      }
    });

  const setStatus = (id: number, date: string, to: NewStatus) => {
    // Does nothing once the page shows another day.
    const update = (values: Partial<Habit>) =>
      setToday((now) =>
        now.state === "ready" && now.date === date
          ? {
              ...now,
              habits: now.habits.map((habit) =>
                habit.id === id ? { ...habit, ...values } : habit,
              ),
            }
          : now,
      );

    update({ change: { to, state: "saving" } });
    void inTurn(async () => {
      const result = await saveStatus(id, date, to).catch(() => "failed");
      if (result === "saved") update({ status: to, change: undefined });
      else if (result === "outdated" && (await load()))
        update({ change: undefined });
      else update({ change: { to, state: "failed" } });
    });
  };

  return { today, reload, add, setStatus };
}
