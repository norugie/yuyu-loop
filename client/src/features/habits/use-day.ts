import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { useQueue } from "@/use-queue";
import type {
  AddedHabit,
  DayAnswer,
  HabitStatus,
  NewHabit,
} from "../../../../shared/habits";
import { firstDayOf } from "../../../../shared/weekdays";
import { fetchDay, saveChange, saveHabit, saveStatus } from "./api";
import {
  type Day,
  dayToReload,
  type Habit,
  type HabitChange,
  hasFailed,
  isPast,
  shows,
  withAdded,
  withAnswer,
  withChange,
  withFailedLoad,
} from "./habit";

const worked = (request: Promise<unknown>): Promise<boolean> =>
  request.then(
    () => true,
    () => false,
  );

/**
 * The habits of the day that a page shows, and the ways to change them. While
 * the page isn't open, nothing is loaded, but what was started is finished.
 */
export function useDay(inTurn: ReturnType<typeof useQueue>, open: boolean) {
  const [day, setDay] = useState<Day>({ state: "loading" });
  /** The same day, for requests that start or end between two renders */
  const latest = useRef(day);
  /** How many changes couldn't be saved so far */
  const failures = useRef(0);
  /** Something couldn't be saved after the page was left. */
  const [failedUnseen, setFailedUnseen] = useState(false);
  const isOpen = useRef(open);
  const countFailure = () => {
    failures.current++;
    if (!isOpen.current) setFailedUnseen(true);
  };

  const update = useCallback((change: (old: Day) => Day) => {
    latest.current = change(latest.current);
    setDay(latest.current);
  }, []);

  /** Gives nothing if it failed, and then the page stays as it was. */
  const load = useCallback(
    async (date?: string): Promise<DayAnswer | undefined> => {
      const wanted = date ?? dayToReload(latest.current);
      const answer = await fetchDay(wanted).catch(() => undefined);
      if (answer) update((old) => withAnswer(old, answer));
      return answer;
    },
    [update],
  );

  const reload = useCallback(
    () =>
      inTurn(async () => {
        if (!(await load())) update(withFailedLoad);
      }),
    [inTurn, load, update],
  );

  useLayoutEffect(() => {
    isOpen.current = open;
    if (open) setFailedUnseen(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    // The day may have changed, in the background or on a page left open.
    const onVisible = () => {
      if (document.visibilityState === "visible") void reload();
    };
    // The click that opened the page can save a name that was being typed on
    // another one. That goes first, so this page shows it.
    const opening = setTimeout(reload);
    document.addEventListener("visibilitychange", onVisible);
    const timer = setInterval(onVisible, 5 * 60 * 1000);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      clearTimeout(opening);
      clearInterval(timer);
    };
  }, [open, reload]);

  /** Shows another day: a date, or "today". The old one stays until it is there. */
  const goTo = (to: string) => {
    const failedBefore = failures.current;
    const setGoal = (goingTo?: string) =>
      update((now) => (now.state === "ready" ? { ...now, goingTo } : now));
    const isGoal = () =>
      latest.current.state === "ready" && latest.current.goingTo === to;

    setGoal(to);
    const move = async () => {
      // A later click asked for another day.
      if (!isGoal()) return;
      // Something that was still being saved failed. Leaving would hide that.
      if (failures.current > failedBefore) setGoal(undefined);
      else if (!(await load(to)) && isGoal()) update(withFailedLoad);
    };
    // The same click can save a name that was being typed. That goes first.
    setTimeout(() => inTurn(move));
  };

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
      if (!answer) {
        update((now) =>
          withFailedLoad(added ? withAdded(now, added, habit) : now),
        );
      }
      // Every answer can get lost while the list shows that it was saved.
      const listed =
        answer &&
        [...answer.habits, ...answer.notDue].find(
          ({ requestId }) => requestId === habit.requestId,
        );
      if (!added && !listed) countFailure();
      return (
        added ??
        (listed && {
          id: listed.id,
          firstDay: firstDayOf(listed.weekdays, answer.today),
        })
      );
    });

  const setStatus = (id: number, date: string, to: HabitStatus) => {
    // Does nothing once the page shows another day.
    const updateHabit = (values: Partial<Habit>) =>
      update((now) =>
        now.state === "ready" && now.date === date
          ? {
              ...now,
              habits: now.habits.map((habit) =>
                habit.id === id ? { ...habit, ...values } : habit,
              ),
            }
          : now,
      );

    const { current: now } = latest;
    const wasToday = now.state === "ready" && !isPast(now);
    const failed: Partial<Habit> = { change: { to, state: "failed" } };

    /** A tick that seemed to fail: shows whether it did, on its own day. */
    const checkFailure = async () => {
      const answer = await load(date);
      if (!answer) update(withFailedLoad);
      const saved = answer?.habits.find((habit) => habit.id === id);
      if (saved?.status !== to) {
        countFailure();
        // The page may have moved on already, and is back on that day now.
        updateHabit(failed);
        return;
      }
      const { current: shown } = latest;
      const canMoveOn = shown.state === "ready" && !hasFailed(shown);
      if (wasToday && canMoveOn && isPast(shown)) await load("today");
    };

    updateHabit({ change: { to, state: "saving" } });
    void inTurn(async () => {
      const saved = await worked(saveStatus(id, date, to));
      updateHabit(saved ? { status: to, change: undefined } : failed);
      if (!saved) await checkFailure();
      else if (!(await load())) {
        // Only the server knows the new numbers.
        updateHabit({ progress: null });
        update(withFailedLoad);
      }
    });
  };

  /** Loads the day again, and then sends the ticks that couldn't be saved. */
  const retry = async () => {
    const { current: before } = latest;
    await reload();
    const { current: now } = latest;
    if (now.state !== "ready" || now.outdated) return;
    for (const { id, change } of now.habits) {
      if (change?.state === "failed") setStatus(id, now.date, change.to);
    }
    if (before.state !== "ready" || isPast(before)) return;
    // Only a failed tick kept the page on a day that is over by now.
    await inTurn(async () => {
      const { current: shown } = latest;
      if (shown.state !== "ready" || shown.date !== before.date) return;
      if (isPast(shown) && !hasFailed(shown)) await load("today");
    });
  };

  /** Says whether the change was saved. */
  const change = (
    id: number,
    date: string,
    values: HabitChange,
  ): Promise<boolean> =>
    inTurn(async () => {
      let accepted = await worked(saveChange(id, date, values));
      let answer = await load();
      // Unlike a tick, a change always means "from today on". So when the page
      // still showed yesterday, it is sent again for the new day.
      if (!accepted && answer && answer.today !== date) {
        accepted = await worked(saveChange(id, answer.today, values));
        answer = await load();
      }
      if (!answer) {
        update((now) =>
          withFailedLoad(accepted ? withChange(now, id, values) : now),
        );
      }
      const saved =
        accepted || (answer !== undefined && shows(answer, id, values));
      if (!saved) countFailure();
      return saved;
    });

  return { day, failedUnseen, reload, retry, goTo, add, change, setStatus };
}

/** What a page gets to show a day */
export type DayView = Omit<
  ReturnType<typeof useDay>,
  "failedUnseen" | "reload"
>;
