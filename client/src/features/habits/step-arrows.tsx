import { ChevronLeft, ChevronRight } from "lucide-react";
import type { RefObject } from "react";
import { Button } from "@/components/ui/button";

interface Props {
  unit: "day" | "month";
  /** Without it, there is nothing further back. */
  onBack: (() => void) | undefined;
  onForward: (() => void) | undefined;
  back?: RefObject<HTMLButtonElement | null>;
}

/** Two arrows. An unavailable one isn't `disabled`, because then it would lose the focus. */
export function StepArrows({ unit, onBack, onForward, back }: Props) {
  return (
    <>
      <Button
        ref={back}
        variant="icon"
        aria-label={`Previous ${unit}`}
        aria-disabled={!onBack}
        className="-ml-3 aria-disabled:opacity-40"
        onClick={onBack}
      >
        <ChevronLeft aria-hidden="true" />
      </Button>
      <Button
        variant="icon"
        aria-label={`Next ${unit}`}
        aria-disabled={!onForward}
        className="aria-disabled:opacity-40"
        onClick={onForward}
      >
        <ChevronRight aria-hidden="true" />
      </Button>
    </>
  );
}
