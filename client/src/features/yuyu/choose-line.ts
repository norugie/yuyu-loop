import type { CharacterLines } from "./lines";

/** How many of today's habits are done, out of the ones that are due */
export interface Progress {
  done: number;
  due: number;
}

export function chooseLine(
  lines: CharacterLines,
  { done, due }: Progress,
): string {
  if (due === 0) return lines.nothingDue;
  if (done === 0) return lines.noneDone;
  return done < due ? lines.someDone(done) : lines.allDone;
}
