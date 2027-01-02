import { toRadians } from "./geometry/angles";

/**
 * Every angle and size threshold the designer uses, in one place. Angles are in degrees and
 * sizes in inches unless a name says otherwise.
 */
export const CONFIG = {
  /** Sizes this close count as the same. */
  tol: 1 / 64,
  /**
   * How far an arc's two half axes can differ, as a fraction of the longer, and still be a circle's:
   * enough for sizes rounded to a few decimals, and too little to measure.
   */
  circularRatio: 0.001,
  /** Floating-point slack for "is this zero". */
  eps: 1e-9,
  /** Two curved ends join smoothly when their tangents agree within this. */
  smoothJoinDeg: 12,
  /** A tangent is near horizontal when within this of horizontal. */
  nearHorizontalDeg: 25,
  /** An arc rising at least this steeply from below the surface is quirked (Whelan p. 397). */
  quirkSlopeDeg: 45,
  /** A step continues a vertical end when a junction tangent is within this of the step. */
  continuationDeg: 15,
  /** Where a beak's convex arc meets its concave arc, as a fraction of its width. */
  beakSplit: 0.45,
  /** The sweep of an arc that reaches the vertical: a full quarter. */
  fullSweepDeg: 90,
  /** The smallest sweep drawn; a smaller one looks the same at the same size. */
  minSweepDeg: 1,
  /**
   * The sweep a seed gives an arc whose vertical end would hide a step beside it: the longest 5°
   * step whose end clears {@link CONFIG.continuationDeg} for every swept type at its default curve.
   */
  seedSweepDeg: 70,
  /** Significant digits a size is taken to have, when all beyond them is floating-point error. */
  driftDigits: 10,
  /** The largest floating-point error in a size, as a fraction of it. */
  driftRatio: 1e-13,
  /** Smallest width, rise or radius the geometry accepts. */
  minDimension: 0.001,
  /** Smallest height of a chord arc (bead, flute, scotia, beak, gothic bead). */
  minChordHeight: 0.01,
  /** Smallest sagitta of a lying ogee's humps. */
  minLyingSagitta: 0.005,
  /** Below this fillet width an astragal isn't softened. */
  minSoftFillet: 0.001,
  /** Fillet blends of a soft astragal: at most this fraction of the bead radius. */
  softRhoMax: 0.3,
  /** Fillet blends of a soft astragal: at most this fraction of the room the fillet leaves. */
  softRhoRoom: 0.95,
  /** The shortest turn, in radians, of a neighbor's arc that a quirk carries on. */
  minContinuationRad: 1e-6,
  /** How far from the fraction it reads as, in sixteenths, a size still shows as exact. */
  exactSixteenth: 0.02,
  /** Two element ends closer than this are drawn as one. */
  sameEnd: 1e-6,
  /** The shortest chord the drawing shows. */
  minChord: 0.05,
  /** A tangent within this of vertical is vertical, where the outline may turn straight back. */
  verticalDeg: 1,
  /** A groove narrower than this, or wood between two walls thinner than this, can't be cut. */
  minCutWidth: 1 / 32,
} as const;

/** The angle thresholds of {@link CONFIG} in radians, and the sines compared against them. */
export const ANGLES = Object.freeze({
  /** {@link CONFIG.smoothJoinDeg} in radians. */
  smoothJoin: toRadians(CONFIG.smoothJoinDeg),
  /** The sine of {@link CONFIG.smoothJoinDeg}: an end this close to horizontal is level. */
  smoothJoinSine: Math.sin(toRadians(CONFIG.smoothJoinDeg)),
  /** The sine of {@link CONFIG.nearHorizontalDeg}. */
  nearHorizontalSine: Math.sin(toRadians(CONFIG.nearHorizontalDeg)),
  /** {@link CONFIG.continuationDeg} in radians. */
  continuation: toRadians(CONFIG.continuationDeg),
  /** The sine of {@link CONFIG.verticalDeg}: a tangent whose cosine is within it is vertical. */
  verticalSine: Math.sin(toRadians(CONFIG.verticalDeg)),
});
