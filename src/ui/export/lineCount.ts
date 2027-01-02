/**
 * Estimates the lines `text` wraps to in a `width`, from the width `widthOf` gives each character,
 * breaking only the words longer than a line.
 */
export function lineCount(text: string, width: number, widthOf: (char: string) => number): number {
  const space = widthOf(" ");
  let lines = 1;
  let used = 0;
  for (const word of text.split(" ")) {
    let joined = used === 0 ? 0 : used + space;
    for (const char of word) joined += widthOf(char);
    if (joined <= width) {
      used = joined;
      continue;
    }
    if (used > 0) lines += 1;
    used = 0;
    for (const char of word) {
      const next = widthOf(char);
      if (used + next > width) {
        lines += 1;
        used = 0;
      }
      used += next;
    }
  }
  return lines;
}
