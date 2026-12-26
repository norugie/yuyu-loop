import {
  type ComponentProps,
  type RefObject,
  useLayoutEffect,
  useRef,
} from "react";
import { Button } from "@/components/ui/button";

interface Props extends ComponentProps<typeof Button> {
  /** Takes the focus over when this button disappears while it has the focus */
  focusAfter: RefObject<HTMLElement | null>;
}

/** A button that goes away, for example because its work is done */
export function TemporaryButton({ focusAfter, ...props }: Props) {
  const button = useRef<HTMLButtonElement>(null);

  // A layout effect cleans up just before the button leaves the page.
  useLayoutEffect(() => {
    const element = button.current;
    return () => {
      if (element !== document.activeElement) return;
      // The button can float over any part of the page, so that stays in view.
      focusAfter.current?.focus({ preventScroll: true });
    };
  }, [focusAfter]);

  return <Button ref={button} {...props} />;
}
