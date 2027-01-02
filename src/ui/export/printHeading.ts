import type { CodeVariants } from "../../core/naming/codes";
import { lineCount } from "./lineCount";
import { PRINT_LAYOUT } from "./printLayout";

/** The heading's line of codes: the code, and the one without step letters when it differs. */
export function codeLine({ withSteps, withoutSteps }: CodeVariants): string {
  const code = `Code ${withSteps}`;
  return withoutSteps === withSteps ? code : `${code} · without step letters ${withoutSteps}`;
}

const { page, heading } = PRINT_LAYOUT;

/**
 * Works out the height of a template's heading, in inches: everything from the top of the sheet
 * through the calibration bar, or through the measures line when the drawings are `shrunk`. Allows
 * for a `name` that wraps, as `nameWidth` gives its width, or a `codes` line that does.
 */
export function headingHeight(
  name: string,
  codes: string,
  shrunk: boolean,
  nameWidth: (text: string) => number,
): number {
  return (
    (shrunk ? heading.shrunk : heading.fullSize) +
    lineCount(name, page.width, nameWidth) * heading.nameLine +
    lineCount(codes, page.width, (text) => text.length * heading.codeChar) * heading.codeLine
  );
}
