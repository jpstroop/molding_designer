import { PRINT_LAYOUT } from "./printLayout";

const { charWidths, otherCharWidth } = PRINT_LAYOUT.table;

const WIDTHS: ReadonlyMap<string, number> = new Map(
  charWidths.flatMap(({ chars, width }) => Array.from(chars, (char) => [char, width] as const)),
);

/** The width of a character in the element table, in inches, or a little more. */
export function charWidth(char: string): number {
  return WIDTHS.get(char) ?? otherCharWidth;
}

/** The width of a text on one line in the element table, in inches, or a little more. */
export function textWidth(text: string): number {
  let width = 0;
  for (const char of text) width += charWidth(char);
  return width;
}
