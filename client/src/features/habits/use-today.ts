import { useCallback, useEffect, useRef, useState } from "react";
import type { TodayAnswer } from "../../../../shared/habits";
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

  /** Gives nothing if it failed, and then the page stays as it was. */
  const load = useCallback(async (): Promise<TodayAnswer | undefined> => {
    const answer = await fetchToday().catch(() => undefined);
    if (answer) setToday((old) => withAnswer(old, answer));
    return answer;
  }, []);

  const reload = useCallback(
    () =>
      inTurn(async () => {
        if (await load()) return;
        setToday((old) =>
          old.state === "ready"
            ? { ...old, outdated: true }
            : { state: "failed" },
        );
      }),
    [inTurn, load],
  );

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
  const add = (name: string): Promise<boolean> => {
    const known = today.state === "ready" ? today.habits.map((h) => h.id) : [];
    return inTurn(async () => {
      const habit = await saveHabit(name).catch(() => undefined);
      // The list can tell two things: whether a new day has started, and
      // whether the habit was saved although its answer got lost.
      const answer = await load();
      if (habit && !answer) {
        setToday((now) =>
          now.state === "ready"
            ? { ...now, habits: [...now.habits, habit] }
            : now,
        );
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
      const result = await saveStatus(id, date, to).catch(() => "failed");
      if (result === "saved") {
        update({ status: to, change: undefined });
        setToday((now) =>
          now.state === "ready" ? { ...now, outdated: false } : now,
        );
      } else if (result === "outdated" && (await load()))
        update({ change: undefined });
      else update({ change: { to, state: "failed" } });
    });
  };

  return { today, reload, add, setStatus };
}
