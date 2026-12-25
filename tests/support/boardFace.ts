import type { ProfileElement } from "../../src/core/element";
import { createElements } from "../../src/core/element";
import { buildProfile } from "../../src/core/geometry/build";
import { bounds } from "../../src/core/geometry/primitives";
import { nth } from "./queries";

/** A sixteenth of an inch. */
export const S = 1 / 16;

/** The elements of one side. */
export type Sequence = ReadonlyArray<ProfileElement>;

/** FILLET, raised REVERSE OGEE and FILLET, the ogee's step `step` sixteenths. */
export function raisedOgee(step: number): Sequence {
  return createElements([
    { type: "fillet" },
    { type: "reverseOgee", w: 0.5, h: 0.25, step: step * S },
    { type: "fillet" },
  ]);
}

/** How far the highest point lifts the face above where the innermost step puts it, in inches. */
export function gap(elements: Sequence): number {
  return buildProfile(elements).faceGap;
}

/** How deep each element's top is below the face. */
export function depths(elements: Sequence): ReadonlyArray<number> {
  const p = buildProfile(elements);
  return p.segments.map((s) => (p.endY - bounds(s).maxY) / S);
}

/** How far the highest element stands above where the innermost one puts the face. */
export function overFace(elements: Sequence): number {
  const p = buildProfile(elements);
  const tops = p.segments.map((s) => bounds(s).maxY);
  return Math.max(0, Math.max(...tops) - Math.max(p.endY - p.faceGap, tops[0] ?? 0));
}

/** The sequence as it is drawn on a one-sided profile, a raised innermost step counting as 0. */
function asDrawn(elements: Sequence): Sequence {
  return elements.map((e, k) => (k === 0 && e.step > 0 ? { ...e, step: 0 } : e));
}

/** The elements of `out` with another step than `after` is drawn with. */
export function lowerings(out: Sequence, after: Sequence): Sequence {
  const drawn = asDrawn(after);
  return out.filter((e, k) => e.step !== nth(drawn, k).step);
}
