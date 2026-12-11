import type { Analysis } from "../../core/analysis";
import type { ProfileElement } from "../../core/element";
import type { BoardLayout } from "../../core/geometry/board";
import type { Profile } from "../../core/geometry/build";
import type { RightSide } from "../../core/sides";
import { builtRight } from "../../core/sides";
import { hasCenter } from "../../core/sides";
import { frac } from "../../core/units";
import { plural } from "../text/plural";

/** The measures line shown with the name: width on, depth down, the chord and the element count. */
export function dimensionsText(profile: Profile, elementCount: number): string {
  if (elementCount === 0) return "No elements";
  const angle = Math.round(profile.chordAngleDeg);
  return `Cuts ${frac(profile.width)} on × ${frac(profile.depth)} down · chord ${frac(profile.chord)} at ${angle}° · ${plural(elementCount, "element")}`;
}

/**
 * The measures line for a two-sided profile: the board's width, its depth from the highest point
 * of the profile to the lowest, and the element count.
 */
export function boardDimensionsText(board: BoardLayout, elementCount: number): string {
  const deep = frac(board.depth + board.rise);
  return `${frac(board.width)} wide × ${deep} deep · ${plural(elementCount, "element")}`;
}

/**
 * The measures line shown with a profile's title: the profile's own measures when it is
 * one-sided, the board's when it is two-sided.
 */
export function measuresText(
  left: ReadonlyArray<ProfileElement>,
  right: RightSide,
  analysis: Analysis,
  board: BoardLayout,
): string {
  const other = builtRight(left, right);
  if (other === undefined) return dimensionsText(analysis.profile, left.length);
  const count = left.length + other.length + (hasCenter(right.center) ? 1 : 0);
  return boardDimensionsText(board, count);
}
