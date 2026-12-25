import type { RefObject } from "react";
import { TemporaryButton } from "@/components/temporary-button";

interface Props {
  text: string;
  /** What the button is for, for screen readers */
  about: string;
  /** Takes the focus when this goes away */
  focusAfter: RefObject<HTMLElement | null>;
  onRetry: () => void;
}

export function Problem({ text, about, focusAfter, onRetry }: Props) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
      <p role="alert" className="text-base font-bold text-destructive">
        {text}
      </p>
      <TemporaryButton
        focusAfter={focusAfter}
        variant="secondary"
        aria-label={`Try again: ${about}`}
        className="px-3"
        onClick={onRetry}
      >
        Try again
      </TemporaryButton>
    </div>
  );
}
