import { useCallback, useEffect, useRef, useState } from "react";
import type {
  AddedHabit,
  NewHabit,
  TodayAnswer,
} from "../../../../shared/habits";
import { fetchToday, saveHabit, saveStatus } from "./api";
import {
  type Habit,
  type NewStatus,
  type Today,
  withAdded,
  withAnswer,
  withFailedLoad,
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

  /** Gives nothing if the habit couldn't be saved. */
  const add = (habit: NewHabit): Promise<AddedHabit | undefined> =>
    inTurn(async () => {
      // If only the answer got lost, asking once more finds the saved habit.
      const added = await saveHabit(habit)
        .catch(() => saveHabit(habit))
        .catch(() => undefined);
      const answer = await load();
      if (added && !answer) {
        setToday((now) => withFailedLoad(withAdded(now, added, habit)));
      }
      // Every answer can get lost while the list shows that it was saved.
      const listed = answer?.habits.find(
        ({ requestId }) => requestId === habit.requestId,
      );
      return (
        added ?? (answer && listed && { id: listed.id, firstDay: answer.date })
      );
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
