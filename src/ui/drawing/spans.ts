import type { Profile } from "../../core/geometry/build";
import { bounds } from "../../core/geometry/primitives";
import type { Point } from "../../core/geometry/primitives";
import type { Primitive } from "../../core/geometry/primitives";
import type { Frame } from "../../core/geometry/svgPath";
import { toScreen } from "../../core/geometry/svgPath";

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

/** A box in screen pixels. */
export interface PixelBox {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

/** A span's box on screen, `pad` pixels out on every side. */
export function screenBox(f: Frame, span: Span, pad: number): PixelBox {
  const [x0, y0] = toScreen(f, [span.lo, span.top]);
  const [x1, y1] = toScreen(f, [span.hi, span.bottom]);
  return { x0: x0 - pad, y0: y0 - pad, x1: x1 + pad, y1: y1 + pad };
}

/** The square box in pixels reaching `half` pixels out from `at` on every side. */
export function boxAround([x, y]: Point, half: number): PixelBox {
  return { x0: x - half, y0: y - half, x1: x + half, y1: y + half };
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
