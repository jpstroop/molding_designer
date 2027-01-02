import type { Analysis } from "../../core/analysis";
import type { ProfileElement } from "../../core/element";
import type { BoardLayout } from "../../core/geometry/board";
import type { Profile } from "../../core/geometry/build";
import type { RightSide } from "../../core/sides";
import { builtRight } from "../../core/sides";
import { hasCenter } from "../../core/sides";
import { frac } from "../../core/units";
import { plural } from "../text/plural";

/** Writes an overall width or depth, in inches. */
type SizeFormat = (inches: number) => string;

/**
 * The measures line shown with the name: width on and depth down as `size` writes them, the chord
 * and the element count.
 */
export function dimensionsText(profile: Profile, elementCount: number, size: SizeFormat): string {
  if (elementCount === 0) return "No elements";
  const angle = Math.round(profile.chordAngleDeg);
  return `Cuts ${size(profile.width)} on × ${size(profile.depth)} down · chord ${frac(profile.chord)} at ${angle}° · ${plural(elementCount, "element")}`;
}

/**
 * The measures line for a two-sided profile: the board's width and its depth from the highest
 * point of the profile to the lowest, as `size` writes them, and the element count.
 */
export function boardDimensionsText(
  board: BoardLayout,
  elementCount: number,
  size: SizeFormat,
): string {
  const deep = size(board.depth + board.rise);
  return `${size(board.width)} wide × ${deep} deep · ${plural(elementCount, "element")}`;
}

/**
 * The measures line shown with a profile's title: the profile's own measures when it is
 * one-sided, the board's when it is two-sided. `size` writes the overall width and depth.
 */
export function measuresText(
  left: ReadonlyArray<ProfileElement>,
  right: RightSide,
  { profile }: Analysis,
  board: BoardLayout,
  size: SizeFormat,
): string {
  const other = builtRight(left, right);
  if (other === undefined) return dimensionsText(profile, left.length, size);
  const count = left.length + other.length + (hasCenter(right.center) ? 1 : 0);
  return boardDimensionsText(board, count, size);
}
