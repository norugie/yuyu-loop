/** What a character says, by how much of today is done. */
export interface CharacterLines {
  nothingDue: string;
  noneDone: string;
  someDone: (done: number) => string;
  allDone: string;
}

const words = ["none", "one", "two", "three", "four", "five", "six", "seven"];
const count = (n: number) => words[n] ?? String(n);
const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

// The voice is described in DESIGN.md, section 4.
export const yuyuLines: CharacterLines = {
  nothingDue:
    "Nothing on the menu today. Shall we sit and watch the clouds? That one looks like soup.",
  noneDone:
    "The ink is still wet and the page is still blank. How exciting! Shall we ruin it beautifully?",
  someDone: (done) =>
    `${capital(count(done))} done already? I only counted ${count(done - 1)}. I was watching the dumplings. ...And you, of course.`,
  allDone:
    "All of them! Even the ghosts are clapping. It's very quiet, but it's heartfelt.",
};
