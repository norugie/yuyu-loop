import { useCallback, useEffect, useState } from "react";
import type {
  AddedHabit,
  NewHabit,
  TodayAnswer,
} from "../../../../shared/habits";
import { firstDayOf } from "../../../../shared/weekdays";
import { fetchToday, saveChange, saveHabit, saveStatus } from "./api";
import {
  type Habit,
  type HabitChange,
  type NewStatus,
  shows,
  type Today,
  withAdded,
  withAnswer,
  withChange,
  withFailedLoad,
} from "./habit";
import { useQueue } from "./use-queue";

/** Today's habits, and the ways to change them. */
export function useToday() {
  const [today, setToday] = useState<Today>({ state: "loading" });

  const inTurn = useQueue();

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
      const listed =
        answer &&
        [...answer.habits, ...answer.notDue].find(
          ({ requestId }) => requestId === habit.requestId,
        );
      return (
        added ??
        (listed && {
          id: listed.id,
          firstDay: firstDayOf(listed.weekdays, answer.date),
        })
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

  /** Says whether the change was saved. */
  const change = (
    id: number,
    date: string,
    values: HabitChange,
  ): Promise<boolean> =>
    inTurn(async () => {
      const send = (day: string) =>
        saveChange(id, day, values).then(
          () => true,
          () => false,
        );
      let accepted = await send(date);
      let answer = await load();
      // Unlike a tick, a change always means "from today on". So when the page
      // still showed yesterday, it is sent again for the new day.
      if (!accepted && answer && answer.date !== date) {
        accepted = await send(answer.date);
        answer = await load();
      }
      if (accepted && !answer) {
        setToday((now) => withFailedLoad(withChange(now, id, values)));
      }
      return accepted || (answer !== undefined && shows(answer, id, values));
    });

  return { today, reload, add, change, setStatus };
}
