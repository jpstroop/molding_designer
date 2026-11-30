import type { Profile } from "../../core/geometry/build";
import { bounds } from "../../core/geometry/primitives";

/** An element's extent on the drawing, in inches. */
export interface Span {
  readonly lo: number;
  readonly hi: number;
  readonly mid: number;
  readonly top: number;
  readonly bottom: number;
}

/** Where a dragged element would land: its slot among the other elements, and the line's x. */
export interface Insertion {
  readonly slot: number;
  readonly x: number;
}

/** Each element's span, indexed like the elements. */
export function elementSpans(profile: Pick<Profile, "segments">): ReadonlyArray<Span> {
  return profile.segments.map((prims) => {
    const b = bounds(prims, prims.length === 0 ? [[0, 0]] : []);
    return { lo: b.minX, hi: b.maxX, mid: (b.minX + b.maxX) / 2, top: b.maxY, bottom: b.minY };
  });
}

/**
 * The slot for a drop at x, leaving out the element at `exclude` (−1 for a new one): the number
 * of remaining elements whose midpoint lies to the right of x. The line sits
 * between the neighbours on either side of the slot.
 */
export function insertionAt(spans: ReadonlyArray<Span>, x: number, exclude: number): Insertion {
  const rest = spans.filter((_, k) => k !== exclude);
  let slot = 0;
  for (const s of rest) if (s.mid > x) slot++;
  const inner = rest[slot - 1];
  const edge = rest[slot];
  if (inner === undefined) return { slot, x: edge === undefined ? 0 : edge.hi };
  if (edge === undefined) return { slot, x: inner.lo };
  return { slot, x: (inner.lo + edge.hi) / 2 };
}
