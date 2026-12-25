import type { CharacterLines } from "./lines";

/** How many of today's habits are done, out of the ones that are due */
interface Progress {
  done: number;
  due: number;
}

/** What there is to talk about: today, or a page that is still empty */
export type Subject = Progress | "goals" | "journal";

export function chooseLine(lines: CharacterLines, about: Subject): string {
  if (typeof about === "string") return lines[about];
  const { done, due } = about;
  if (due === 0) return lines.nothingDue;
  if (done === 0) return lines.noneDone;
  return done < due ? lines.someDone(done) : lines.allDone;
}
