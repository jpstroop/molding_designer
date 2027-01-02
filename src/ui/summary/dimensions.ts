import type { Analysis } from "../../core/analysis";
import type { ProfileElement } from "../../core/element";
import type { Profile } from "../../core/geometry/build";
import type { RightSide } from "../../core/sides";
import { builtRight } from "../../core/sides";
import { hasCenter } from "../../core/sides";
import { frac } from "../../core/units";
import { plural } from "../text/plural";

/** A profile's overall width and depth, as they are written. */
export interface OverallSize {
  readonly width: string;
  readonly depth: string;
}

/** The measures line shown with the name: width on, depth down, the chord and the element count. */
export function dimensionsText(profile: Profile, elementCount: number, size: OverallSize): string {
  if (elementCount === 0) return "No elements";
  const angle = Math.round(profile.chordAngleDeg);
  return `Cuts ${size.width} on × ${size.depth} down · chord ${frac(profile.chord)} at ${angle}° · ${plural(elementCount, "element")}`;
}

/**
 * The measures line for a two-sided profile: the board's width, its depth from the highest point
 * of the profile to the lowest, and the element count.
 */
export function boardDimensionsText(elementCount: number, size: OverallSize): string {
  return `${size.width} wide × ${size.depth} deep · ${plural(elementCount, "element")}`;
}

/**
 * The measures line shown with a profile's title: the profile's own measures when it is
 * one-sided, the board's when it is two-sided. `size` is the overall size of whichever it is.
 */
export function measuresText(
  left: ReadonlyArray<ProfileElement>,
  right: RightSide,
  { profile }: Analysis,
  size: OverallSize,
): string {
  const other = builtRight(left, right);
  if (other === undefined) return dimensionsText(profile, left.length, size);
  const count = left.length + other.length + (hasCenter(right.center) ? 1 : 0);
  return boardDimensionsText(count, size);
}
