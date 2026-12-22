import type { CodeVariants } from "../../core/naming/codes";
import { PRINT_LAYOUT } from "./printLayout";

/** The heading's line of codes: the code, and the one without step letters when it differs. */
export function codeLine({ withSteps, withoutSteps }: CodeVariants): string {
  const code = `Code ${withSteps}`;
  return withoutSteps === withSteps ? code : `${code} · without step letters ${withoutSteps}`;
}

const { page, heading } = PRINT_LAYOUT;

/** The lines `text` wraps to across the sheet, breaking only the words longer than a line. */
function lineCount(text: string, charWidth: number): number {
  const perLine = Math.floor(page.width / charWidth);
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

/**
 * Estimates the height of a template's heading above fitted drawings, in inches: everything from
 * the top of the sheet through the calibration bar, or through the measures line when the drawings
 * are `shrunk`. Allows for a `name` or `codes` line that wraps.
 */
export function headingHeight(name: string, codes: string, shrunk: boolean): number {
  return (
    (shrunk ? heading.shrunk : heading.fullSize) +
    lineCount(name, heading.nameChar) * heading.nameLine +
    lineCount(codes, heading.codeChar) * heading.codeLine
  );
}
