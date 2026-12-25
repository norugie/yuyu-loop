import { useLayoutEffect, useRef } from "react";

/**
 * Keeps the keyboard's place when what has the focus goes away: on the habit's
 * name while the row stays, and up to `onLeave` when the row goes too.
 */
export function useRowFocus(onLeave: () => void) {
  const name = useRef<HTMLButtonElement>(null);
  // React doesn't report a blur when it removes the element with the focus.
  const inside = useRef(false);

  useLayoutEffect(() => {
    if (inside.current && document.activeElement === document.body) {
      name.current?.focus();
    }
  });
  useLayoutEffect(
    () => () => {
      if (inside.current) onLeave();
      // The row can come back later, when the focus is somewhere else.
      inside.current = false;
    },
    [onLeave],
  );

  return {
    name,
    handlers: {
      onFocus: () => {
        inside.current = true;
      },
      onBlur: () => {
        inside.current = false;
      },
    },
  };
}
