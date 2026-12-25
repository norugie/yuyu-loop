import { useCallback, useEffect, useRef } from "react";

/**
 * Runs something once the mouse button or finger is up again, or at once if it
 * is. A click that leaves a field first has to land: what saving the field
 * shows or hides could move what is being clicked.
 */
export function useAfterClick() {
  const pointerIsDown = useRef(false);

  useEffect(() => {
    const down = () => {
      pointerIsDown.current = true;
    };
    const up = () => {
      pointerIsDown.current = false;
    };
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", up, true);
    return () => {
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", up, true);
    };
  }, []);

  return useCallback((run: () => void) => {
    if (!pointerIsDown.current) run();
    else {
      window.addEventListener("pointerup", () => setTimeout(run), {
        once: true,
      });
    }
  }, []);
}
