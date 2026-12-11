import { ANGLES } from "../config";
import { CONFIG } from "../config";
import type { ProfileElement } from "../element";
import { angleBetween } from "../geometry/angles";
import type { EndInfo } from "../geometry/primitives";
import type { Joint } from "./joints";

function nearHorizontal(phi: number): boolean {
  return Math.abs(Math.sin(phi)) < ANGLES.nearHorizontalSine;
}

/** True when an element has no step: it starts level with the element inward of it. */
export function isFlush(e: ProfileElement): boolean {
  return Math.abs(e.step) < CONFIG.eps;
}

/**
 * True when an end at a step, with tangent `phi` in walking order, runs straight on along the
 * step's wall: a raised step's wall runs down, a dropped one's up.
 */
export function runsOnFromStep(phi: number, step: number): boolean {
  return angleBetween(phi, step > 0 ? -Math.PI / 2 : Math.PI / 2) < ANGLES.continuation;
}

/** Whether the step at `outer`, outward of `inner`, is named raised or dropped (Whelan p. 395). */
export function stepModifier(outer: Joint, inner: Joint): "raised" | "dropped" | undefined {
  const st = outer.element.step;
  const edgeEnd = outer.ends.end;
  const innerStart = inner.ends.start;
  // INTERPRETATION: a step that runs straight on from a vertical end isn't named; the modifiers
  // are optional (Whelan p. 395).
  if (runsOnFromStep(edgeEnd.phi, st) || runsOnFromStep(innerStart.phi, st)) return undefined;
  // Whelan p. 400: a step between two curves that would otherwise join smoothly is implied.
  if (
    edgeEnd.curved &&
    innerStart.curved &&
    nearHorizontal(edgeEnd.phi) &&
    nearHorizontal(innerStart.phi) &&
    angleBetween(edgeEnd.phi, innerStart.phi) < ANGLES.smoothJoin
  ) {
    return undefined;
  }
  return st > 0 ? "raised" : "dropped";
}

/**
 * True when `outer` and the element `inner` of it join smoothly, with no quirk, step, point or
 * corner between them: Whelan hyphenates their names (p. 400). False when either is missing.
 */
export function joinsSmoothly(outer: Joint | undefined, inner: Joint | undefined): boolean {
  return (
    outer !== undefined &&
    inner !== undefined &&
    outer.element.type !== "quirk" &&
    inner.element.type !== "quirk" &&
    isFlush(outer.element) &&
    outer.ends.end.curved &&
    inner.ends.start.curved &&
    angleBetween(outer.ends.end.phi, inner.ends.start.phi) < ANGLES.smoothJoin
  );
}

/** True when an end is curved and runs within the smooth-join angle of horizontal. */
export function endsLevel(end: EndInfo): boolean {
  return end.curved && Math.abs(Math.sin(end.phi)) < ANGLES.smoothJoinSine;
}

/**
 * True when `joint` is a fillet understood between the curved ends of `inner` and `outer`, which
 * would join smoothly without it (Whelan p. 400).
 */
export function isImpliedFillet(
  joint: Joint,
  inner: Joint | undefined,
  outer: Joint | undefined,
): boolean {
  const e = joint.element;
  if (e.type !== "fillet" || inner === undefined || outer === undefined) return false;
  if (!isFlush(e) || !isFlush(outer.element)) return false;
  const tb = outer.ends.end;
  const ta = inner.ends.start;
  return (
    tb.curved &&
    ta.curved &&
    angleBetween(tb.phi, ta.phi) < ANGLES.smoothJoin &&
    !nearHorizontal(tb.phi)
  );
}
