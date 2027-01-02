/**
 * Estimates the lines `text` wraps to in a `width`, at `charWidth` a character, breaking only the
 * words longer than a line.
 */
export function lineCount(text: string, charWidth: number, width: number): number {
  const perLine = Math.floor(width / charWidth);
  let lines = 1;
  let used = 0;
  for (const { length } of text.split(" ")) {
    const joined = used === 0 ? length : used + 1 + length;
    if (joined <= perLine) {
      used = joined;
      continue;
    }
    const breaks = Math.ceil(length / perLine) - 1;
    lines += breaks + (used === 0 ? 0 : 1);
    used = length - breaks * perLine;
  }
  return lines;
}
