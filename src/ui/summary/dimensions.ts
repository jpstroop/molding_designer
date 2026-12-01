import type { Profile } from "../../core/geometry/build";
import { frac } from "../../core/units";
import { plural } from "../plural";

/** The measures line shown with the name: width on, depth down, the chord and the element count. */
export function dimensionsText(profile: Profile, elementCount: number): string {
  if (elementCount === 0) return "No elements";
  const angle = Math.round(profile.chordAngleDeg);
  return `Cuts ${frac(profile.width)} on × ${frac(profile.depth)} down · chord ${frac(profile.chord)} at ${angle}° · ${plural(elementCount, "element")}`;
}
