// Made-up data for the sample page in task 2.4. Real data replaces it from
// task 2.5 on, and then this file goes away.

export type HabitStatus = "open" | "done" | "skipped" | "saving" | "failed";

export interface SampleHabit {
  id: number;
  name: string;
  /** The short text beside the name, and the rest of it for screen readers */
  progress?: { short: string; rest: string };
  status: HabitStatus;
}

export const sampleDate = "Thursday 24 December";

export const sampleHabits: SampleHabit[] = [
  {
    id: 1,
    name: "Stretch before breakfast",
    progress: { short: "6 days", rest: "in a row" },
    status: "done",
  },
  {
    id: 2,
    name: "Read for 20 minutes",
    progress: { short: "12 days", rest: "in a row" },
    status: "done",
  },
  {
    id: 3,
    name: "Write one page by hand",
    progress: { short: "3 days", rest: "in a row" },
    status: "open",
  },
  {
    id: 4,
    name: "Cook something that isn't instant noodles, even if it goes a little wrong",
    progress: { short: "1 of 3", rest: "this week" },
    status: "failed",
  },
  {
    id: 5,
    name: "Go for a run",
    progress: { short: "4 days", rest: "in a row" },
    status: "skipped",
  },
];

export const sampleGoal = {
  title: "Read 24 books",
  current: 5,
  target: 24,
  targetDate: "31 December 2027",
};

const words = ["none", "one", "two", "three", "four", "five", "six", "seven"];
const count = (n: number) => words[n] ?? String(n);

/**
 * The example lines from DESIGN.md, section 4. The number follows the list.
 * The "nothing due" line is new, for Youmu to judge.
 */
export function sampleLine(done: number, open: number): string {
  if (done === 0 && open === 0) {
    return "Nothing on the menu today. Shall we sit and watch the clouds? That one looks like soup.";
  }
  if (done === 0) {
    return "The ink is still wet and the page is still blank. How exciting! Shall we ruin it beautifully?";
  }
  if (open === 0) {
    return "All of them! Even the ghosts are clapping. It's very quiet, but it's heartfelt.";
  }
  const seen = count(done);
  return `${seen[0]?.toUpperCase()}${seen.slice(1)} done already? I only counted ${count(done - 1)}. I was watching the dumplings. ...And you, of course.`;
}
