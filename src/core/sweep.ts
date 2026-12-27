import { CONFIG } from "./config";
import type { ParamKey } from "./document/paramFields";
import type { ProfileElement } from "./element";
import type { ProfileElementInput } from "./element";
import { TYPE_INFO } from "./elementType";
import { toRadians } from "./geometry/angles";

/** An arc from a level end, as its angle and the parts of its ellipse's half axes it covers. */
export interface ArcSpan {
  /** The ellipse's parametric angle, in radians: the arc's true angle when it is circular. */
  readonly angle: number;
  /** Its width, as a fraction of the horizontal half axis. */
  readonly across: number;
  /** Its rise, as a fraction of the vertical half axis. */
  readonly up: number;
}

/**
 * True for an element whose arcs can stop short of the vertical: an ovolo, cove or scotia, or a
 * reverse ogee that isn't lying.
 */
export function hasSweep(e: Pick<ProfileElementInput, "type" | "mod">): boolean {
  return TYPE_INFO[e.type].swept && e.mod !== "lying";
}

/** True when `key` is the sweep and `e` has a full one, which a file and a summary leave out. */
export function isFullSweep(e: ProfileElement, key: ParamKey): boolean {
  return key === "sweep" && e.sweep === CONFIG.fullSweepDeg;
}

const FULL_SPAN: ArcSpan = { angle: Math.PI / 2, across: 1, up: 1 };

/** What an arc of `sweep` degrees from a level end covers, no less than the smallest one drawn. */
export function arcSpan(sweep: number): ArcSpan {
  if (sweep === CONFIG.fullSweepDeg) return FULL_SPAN;
  // INTERPRETATION: an elliptical arc is measured by its ellipse's parametric angle, which is the
  // true angle when the arc is circular.
  const angle = toRadians(Math.max(sweep, CONFIG.minSweepDeg));
  return { angle, across: Math.sin(angle), up: 1 - Math.cos(angle) };
}

/** `v`, or the short decimal it differs from only by floating-point error. */
function withoutDrift(v: number): number {
  const short = Number(v.toPrecision(CONFIG.driftDigits));
  return Math.abs(v - short) <= Math.abs(v) * CONFIG.driftRatio ? short : v;
}

/**
 * The sizes of an element once its sweep is changed to `sweep` degrees: its arcs stay on the same
 * circles or ellipses and stop sooner or later along them, so changing it back gives back the
 * sizes it had.
 */
export function sizesAtSweep(
  e: ProfileElement,
  sweep: number,
): Pick<ProfileElement, "w" | "h" | "r"> {
  const from = arcSpan(e.sweep);
  const to = arcSpan(sweep);
  const across = to.across / from.across;
  const up = to.up / from.up;
  return {
    w: withoutDrift(e.w * across),
    h: withoutDrift(e.h * up),
    r: withoutDrift(e.r * up),
  };
}
