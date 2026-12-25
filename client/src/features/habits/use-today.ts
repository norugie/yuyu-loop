import { useCallback, useEffect, useRef, useState } from "react";
import type { TodayAnswer } from "../../../../shared/habits";
import { fetchToday, saveHabit, saveStatus } from "./api";
import {
  type Habit,
  type NewStatus,
  type Today,
  withAnswer,
  withFailedLoad,
  withHabit,
} from "./habit";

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

  /** Gives nothing if it failed, and then the page stays as it was. */
  const load = useCallback(async (): Promise<TodayAnswer | undefined> => {
    const answer = await fetchToday().catch(() => undefined);
    if (answer) setToday((old) => withAnswer(old, answer));
    return answer;
  }, []);

  const reload = useCallback(
    () =>
      inTurn(async () => {
        if (!(await load())) setToday(withFailedLoad);
      }),
    [inTurn, load],
  );

  useEffect(() => {
    // The day may have changed, in the background or on a page left open.
    const onVisible = () => {
      if (document.visibilityState === "visible") void reload();
    };
    void reload();
    document.addEventListener("visibilitychange", onVisible);
    const timer = setInterval(onVisible, 5 * 60 * 1000);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(timer);
    };
  }, [reload]);

  // Every change is followed by loading the list. That shows a new day, and a
  // change that was saved although its answer got lost.

  /** Says whether the habit was saved. */
  const add = (name: string): Promise<boolean> => {
    const known = today.state === "ready" ? today.habits.map((h) => h.id) : [];
    return inTurn(async () => {
      const habit = await saveHabit(name).catch(() => undefined);
      const answer = await load();
      if (habit && !answer) {
        setToday((now) => withFailedLoad(withHabit(now, habit)));
      }
      const listed = answer?.habits.some(
        (h) => h.name === name && !known.includes(h.id),
      );
      return habit !== undefined || listed === true;
    });
  };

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
      const saved = await saveStatus(id, date, to).then(
        () => true,
        () => false,
      );
      if (saved) update({ status: to, change: undefined });
      else update({ change: { to, state: "failed" } });
      // After a failed save, the message beside the habit is enough.
      if (!(await load()) && saved) setToday(withFailedLoad);
    });
  };

  return { today, reload, add, setStatus };
}
