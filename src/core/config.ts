/**
 * Every angle and size threshold the core uses, in one place.
 * Angles are in degrees and sizes in inches.
 */
export const CONFIG = {
  /** Matching radii, and deciding whether an arc is circular. */
  tol: 1 / 64,
  /** Floating-point slack for "is this zero". */
  eps: 1e-9,
  /** Two curved ends join smoothly when their tangents agree within this. */
  smoothJoinDeg: 12,
  /** A straight end extends a curve when within this of the curve's tangent. */
  smoothExtensionDeg: 8,
  /** A tangent is near horizontal when within this of horizontal. */
  nearHorizontalDeg: 25,
  /** A step continues a vertical end when a junction tangent is within this of the step. */
  continuationDeg: 15,
  /** How far x may run backward along an element before it counts as an undercut. */
  undercutIn: 0.003,
  /** Snipes bills and hollows reach about this much of a bead (Bickford 2010). */
  beadReachDeg: 150,
  /** Without rabbets, a snipes bill can define a fillet up to this wide. */
  narrowFilletIn: 0.125,
  /** Where a beak's convex arc meets its concave arc, as a fraction of its width. */
  beakSplit: 0.45,
  /** The arc a soft astragal's blend covers, for the cut check. */
  softBlendDeg: 70,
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
  /** A face gap smaller than this isn't reported. */
  faceGapIn: 1e-6,
} as const;
