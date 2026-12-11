import type { Analysis } from "../analysis";
import type { ProfileElement } from "../element";
import type { BoardLayout } from "../geometry/board";
import type { RightSide } from "../sides";
import { builtRight } from "../sides";
import type { CodeVariants } from "./codes";
import { codeVariants } from "./codes";
import { nameTwoSidedWithCodes } from "./twoSided";
import { DEFAULT_NAMING_OPTIONS } from "./whelan";

/** What a profile is called: its name and codes in Whelan's systematic naming. */
export interface ProfileTitle {
  readonly name: string;
  readonly codes: CodeVariants;
}

/**
 * The profile's title: for a one-sided profile its own name and codes; for a two-sided one,
 * Whelan's name for the whole molding.
 */
export function profileTitle(
  left: ReadonlyArray<ProfileElement>,
  right: RightSide,
  analysis: Analysis,
  board: BoardLayout,
): ProfileTitle {
  if (builtRight(left, right) === undefined) {
    return {
      name: analysis.naming.name,
      codes: codeVariants(left, DEFAULT_NAMING_OPTIONS, analysis),
    };
  }
  const { name, codes } = nameTwoSidedWithCodes(left, right, board, DEFAULT_NAMING_OPTIONS);
  return { name, codes };
}
