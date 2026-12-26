import { type RefObject, useCallback, useLayoutEffect, useRef } from "react";
import type { ReadyDay } from "./habit";
import type { useDay } from "./use-day";
import type { RowActions } from "./use-habit-edit";

/** What the rows of a day's habits can do, whether in a list or a table */
export function useRowActions(
  change: ReturnType<typeof useDay>["change"],
  /** Takes the focus when a row leaves */
  title: RefObject<HTMLElement | null>,
) {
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

  return ({ date }: ReadyDay): RowActions => ({
    onChange: (id, values) => change(id, date, values),
    onLeave,
  });
}
