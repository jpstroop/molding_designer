import type { Profile } from "../../core/geometry/build";
import { bounds } from "../../core/geometry/primitives";
import type { Primitive } from "../../core/geometry/primitives";

/** An element's extent on the drawing, in inches. */
export interface Span {
  readonly lo: number;
  readonly hi: number;
  readonly mid: number;
  readonly top: number;
  readonly bottom: number;
}

/** The span of an element's primitives. */
export function spanOf(prims: ReadonlyArray<Primitive>): Span {
  const b = bounds(prims);
  return { lo: b.minX, hi: b.maxX, mid: (b.minX + b.maxX) / 2, top: b.maxY, bottom: b.minY };
}

/** Each element's span, indexed like the elements. */
export function elementSpans(profile: Pick<Profile, "segments">): ReadonlyArray<Span> {
  return profile.segments.map(spanOf);
}

/**
 * The slot for a drop at x, leaving out the element at `exclude` (−1 for a new one): the number
 * of remaining elements on the inner side of x. On the left side the inner side is
 * to the right; on the mirrored right side it is to the left.
 */
export function slotAt(
  spans: ReadonlyArray<Span>,
  x: number,
  exclude: number,
  { mirrored }: { readonly mirrored: boolean },
): number {
  let slot = 0;
  spans.forEach((s, k) => {
    if (k !== exclude && (mirrored ? s.mid < x : s.mid > x)) slot++;
  });
  return slot;
}
