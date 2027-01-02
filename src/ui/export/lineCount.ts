/**
 * Counts the lines `text` wraps to in a `width`, from the width `widthOf` gives a text on one line,
 * breaking only the words longer than a line.
 */
export function lineCount(text: string, width: number, widthOf: (text: string) => number): number {
  if (widthOf(text) <= width) return 1;
  let lines = 1;
  let line = "";
  for (const word of text.split(" ")) {
    const joined = line === "" ? word : `${line} ${word}`;
    if (widthOf(joined) <= width) {
      line = joined;
      continue;
    }
    if (line !== "") lines += 1;
    line = "";
    if (widthOf(word) <= width) {
      line = word;
      continue;
    }
    for (const char of word) {
      const longer = line + char;
      if (line !== "" && widthOf(longer) > width) {
        lines += 1;
        line = char;
      } else {
        line = longer;
      }
    }
  }
  return lines;
}
