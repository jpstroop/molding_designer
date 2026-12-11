import { CONFIG } from "../../core/config";
import type { Profile } from "../../core/geometry/build";
import type { Point } from "../../core/geometry/primitives";
import type { Primitive } from "../../core/geometry/primitives";
import { endPoint } from "../../core/geometry/primitives";
import { startPoint } from "../../core/geometry/primitives";

/**
 * Where each element starts and ends on the profile, without repeats: the drawing marks them so
 * an element's extent is visible, for example an astragal's fillets as part of the astragal.
 */
export function elementEnds(profile: Profile): ReadonlyArray<Point> {
  const out: Array<Point> = [];
  const near = (p: Point, q: Point): boolean =>
    Math.abs(q[0] - p[0]) < CONFIG.sameEnd && Math.abs(q[1] - p[1]) < CONFIG.sameEnd;
  const add = (p: Point): void => {
    if (!out.some((q) => near(p, q))) out.push(p);
  };
  for (const seg of profile.segments) {
    add(startPoint(seg[0] as Primitive));
    add(endPoint(seg[seg.length - 1] as Primitive));
  }
  return out;
}
