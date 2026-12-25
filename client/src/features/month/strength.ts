import type { DayTotal } from "../../../../shared/month";

/** From nothing done to everything done */
export const strengths = [0, 1, 2, 3, 4] as const;
export type Strength = (typeof strengths)[number];

/**
 * How strong a day's color is. The strongest is only for a day on which
 * everything was done. In between, each third has its own.
 */
export function strengthOf({
  done,
  counted,
}: Pick<DayTotal, "done" | "counted">): Strength {
  if (done === 0) return 0;
  if (done === counted) return 4;
  if (done * 3 < counted) return 1;
  return done * 3 < counted * 2 ? 2 : 3;
}
