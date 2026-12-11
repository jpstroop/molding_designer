import { CONFIG } from "../config";
import { toDegrees } from "../geometry/angles";
import type { ProfileElement } from "../element";
import type { Profile } from "../geometry/build";

/**
 * How a bead reads as quirked (Whelan p. 397): `via` a drop at its inner end, or a dropped fillet
 * inward of it narrow enough to be a quirk's bottom (p. 396); and the element it pairs with the
 * quirk, a bead when it reaches the vertical at its outer end, otherwise an ovolo.
 */
export interface QuirkedBead {
  readonly via: "drop" | "fillet";
  readonly partner: "bead" | "ovolo";
}

function riseAt(profile: Profile, k: number): number {
  let rise = 0;
  for (const w of profile.walls) if (w.k === k && !w.face && w.y2 > w.y1) rise += w.y2 - w.y1;
  return rise;
}

/**
 * Whether element k is a bead that Whelan's definitions make a QUIRK BEAD or QUIRK OVOLO: it
 * starts below the surface and rises at the quirk slope or steeper at its inner end (p. 397).
 */
export function quirkedBead(
  k: number,
  elements: ReadonlyArray<ProfileElement>,
  profile: Profile,
): QuirkedBead | undefined {
  const e = elements[k] as ProfileElement;
  if (e.type !== "bead") return undefined;
  const phi = (profile.ends[k] as Profile["ends"][number]).end.phi;
  const slope = toDegrees(Math.atan2(Math.abs(Math.sin(phi)), Math.abs(Math.cos(phi))));
  if (slope < CONFIG.quirkSlopeDeg - CONFIG.eps) return undefined;
  const inner = elements[k - 1];
  // INTERPRETATION: an arc is quirked only where it starts below the surface, at a drop from the
  // next element inward or from a dropped fillet narrow enough to be a quirk's bottom, not at the
  // wall up to the board face (Whelan pp. 396–97).
  const fromDrop = riseAt(profile, k) > CONFIG.eps;
  const fromNarrowFillet =
    !fromDrop &&
    inner !== undefined &&
    inner.type === "fillet" &&
    inner.cite &&
    Math.abs(e.step) < CONFIG.eps &&
    riseAt(profile, k - 1) > CONFIG.eps &&
    inner.w <= riseAt(profile, k - 1) / 2 + CONFIG.eps;
  if (!fromDrop && !fromNarrowFillet) return undefined;
  return {
    via: fromDrop ? "drop" : "fillet",
    // Whelan p. 397: QUIRK BEAD only for a circular arc that reaches the vertical at its outer end.
    partner: e.h >= e.w / 2 - CONFIG.tol ? "bead" : "ovolo",
  };
}
