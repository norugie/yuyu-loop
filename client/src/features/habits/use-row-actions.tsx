import { type RefObject, useCallback, useLayoutEffect, useRef } from "react";
import type { HabitChange, ReadyDay } from "./habit";
import { HabitHistory } from "./habit-history";
import type { useDay } from "./use-day";
import type { RowActions } from "./use-habit-edit";

interface Options {
  change: ReturnType<typeof useDay>["change"];
  /** Takes the focus when a row leaves */
  title: RefObject<HTMLElement | null>;
  /** Shows another day */
  onGo: (date: string) => void;
}

/** What the rows of a day's habits can do, whether in a list or a table */
export function useRowActions({ change, title, onGo }: Options) {
  const focusWasLost = useRef(false);

  // Waits until the whole page is updated, because the row can move elsewhere.
  useLayoutEffect(() => {
    if (!focusWasLost.current) return;
    focusWasLost.current = false;
    title.current?.focus();
  });
  const onLeave = useCallback(() => {
    focusWasLost.current = true;
  }, []);

  return ({ date, loads }: ReadyDay): RowActions => ({
    onChange: (id: number, values: HabitChange) => change(id, date, values),
    onLeave,
    history: (habit) => (
      <HabitHistory habit={habit} today={date} loads={loads} onGo={onGo} />
    ),
  });
}
