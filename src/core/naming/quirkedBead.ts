import { CONFIG } from "../config";
import { toDegrees } from "../geometry/angles";
import type { Joint } from "./joints";

/**
 * How a bead reads as quirked (Whelan p. 397): `via` a drop at its inner end, or a dropped fillet
 * inward of it narrow enough to be a quirk's bottom (p. 396); and the element it pairs with the
 * quirk, a bead when it reaches the vertical at its outer end, otherwise an ovolo.
 */
export interface QuirkedBead {
  readonly via: "drop" | "fillet";
  readonly partner: "bead" | "ovolo";
}

/**
 * Whether `joint` is a bead that Whelan's definitions make a QUIRK BEAD or QUIRK OVOLO: it starts
 * below the surface and rises at the quirk slope or steeper at its inner end (p. 397). `inner` is
 * the element inward of it, if any.
 */
export function quirkedBead(joint: Joint, inner: Joint | undefined): QuirkedBead | undefined {
  const e = joint.element;
  if (e.type !== "bead") return undefined;
  const phi = joint.ends.end.phi;
  const slope = toDegrees(Math.atan2(Math.abs(Math.sin(phi)), Math.abs(Math.cos(phi))));
  if (slope < CONFIG.quirkSlopeDeg - CONFIG.eps) return undefined;
  // INTERPRETATION: an arc is quirked only where it starts below the surface, at a drop from the
  // next element inward or from a dropped fillet narrow enough to be a quirk's bottom, not at the
  // wall up to the board face (Whelan pp. 396–97).
  const fromDrop = joint.rise > CONFIG.eps;
  const fromNarrowFillet =
    !fromDrop &&
    inner !== undefined &&
    inner.element.type === "fillet" &&
    inner.element.cite &&
    Math.abs(e.step) < CONFIG.eps &&
    inner.rise > CONFIG.eps &&
    inner.element.w <= inner.rise / 2 + CONFIG.eps;
  if (!fromDrop && !fromNarrowFillet) return undefined;
  return {
    via: fromDrop ? "drop" : "fillet",
    // Whelan p. 397: QUIRK BEAD only for a circular arc that reaches the vertical at its outer end.
    partner: e.h >= e.w / 2 - CONFIG.tol ? "bead" : "ovolo",
  };
}
