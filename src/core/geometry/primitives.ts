/** A point in inches: x inward from the board edge, y up. */
export type Point = readonly [number, number];

/** A straight segment. */
export interface Line {
  readonly kind: "line";
  readonly from: Point;
  readonly to: Point;
}

/**
 * An axis-aligned elliptical arc, circular when rx = ry: the points
 * (cx + rx·cos t, cy + ry·sin t) for t from t0 to t1. Decreasing t runs clockwise (convex).
 */
export interface Arc {
  readonly kind: "arc";
  readonly cx: number;
  readonly cy: number;
  readonly rx: number;
  readonly ry: number;
  readonly t0: number;
  readonly t1: number;
}

/** One analytic piece of a profile. */
export type Primitive = Line | Arc;

/** The direction of travel and curvature at one end of a primitive. */
export interface EndInfo {
  /** Tangent angle in radians, in the direction of travel. */
  readonly phi: number;
  readonly curved: boolean;
  /** Turning clockwise, so the surface bulges out of the wood. */
  readonly convex: boolean;
}

/** An axis-aligned bounding box. */
export interface Bounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

const HALF_PI = Math.PI / 2;
const MAX_SAMPLE_STEP = Math.PI / 48;

/** A straight segment from `from` to `to`. */
export function line(from: Point, to: Point): Line {
  return { kind: "line", from, to };
}

/** An elliptical arc; see {@link Arc}. */
export function arc(cx: number, cy: number, rx: number, ry: number, t0: number, t1: number): Arc {
  return { kind: "arc", cx, cy, rx, ry, t0, t1 };
}

function arcPoint(a: Arc, t: number): Point {
  return [a.cx + a.rx * Math.cos(t), a.cy + a.ry * Math.sin(t)];
}

/** The point where a primitive starts. */
export function startPoint(p: Primitive): Point {
  return p.kind === "line" ? p.from : arcPoint(p, p.t0);
}

/** The point where a primitive ends. */
export function endPoint(p: Primitive): Point {
  return p.kind === "line" ? p.to : arcPoint(p, p.t1);
}

/** Tangent direction and curvature at the start or end of a primitive, in walking order. */
export function endInfo(p: Primitive, atEnd: boolean): EndInfo {
  if (p.kind === "line") {
    return {
      phi: Math.atan2(p.to[1] - p.from[1], p.to[0] - p.from[0]),
      curved: false,
      convex: false,
    };
  }
  const dir = Math.sign(p.t1 - p.t0);
  const t = atEnd ? p.t1 : p.t0;
  return {
    phi: Math.atan2(dir * p.ry * Math.cos(t), -dir * p.rx * Math.sin(t)),
    curved: true,
    convex: dir < 0,
  };
}

/** Moves a primitive by (dx, dy). */
export function translate(p: Primitive, dx: number, dy: number): Primitive {
  if (p.kind === "line") {
    return line([p.from[0] + dx, p.from[1] + dy], [p.to[0] + dx, p.to[1] + dy]);
  }
  return arc(p.cx + dx, p.cy + dy, p.rx, p.ry, p.t0, p.t1);
}

/** Reflects a primitive in the x axis (y becomes −y), keeping its direction of travel. */
export function flipY(p: Primitive): Primitive {
  if (p.kind === "line") return line([p.from[0], -p.from[1]], [p.to[0], -p.to[1]]);
  return arc(p.cx, -p.cy, p.rx, p.ry, -p.t0, -p.t1);
}

/**
 * Turns a run of primitives to face the other way ("back"): reverses the order and
 * maps (x, y) to (W − x, y − Ye), where (W, Ye) is the run's end point.
 */
export function mirrorRun(run: ReadonlyArray<Primitive>): ReadonlyArray<Primitive> {
  const last = run[run.length - 1];
  if (last === undefined) return run;
  const [w, ye] = endPoint(last);
  return [...run].reverse().map((p): Primitive => {
    if (p.kind === "line")
      return line([w - p.to[0], p.to[1] - ye], [w - p.from[0], p.from[1] - ye]);
    return arc(w - p.cx, p.cy - ye, p.rx, p.ry, Math.PI - p.t1, Math.PI - p.t0);
  });
}

/** Angles of the form k·step strictly between a and b, in travel order. */
function crossings(a: number, b: number, step: number): ReadonlyArray<number> {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const out: Array<number> = [];
  for (let k = Math.floor(lo / step) + 1; k * step < hi; k++) out.push(k * step);
  return a <= b ? out : out.reverse();
}

/** The exact bounding box of primitives, together with any extra points. */
export function bounds(prims: ReadonlyArray<Primitive>, extra: ReadonlyArray<Point> = []): Bounds {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  const take = (q: Point): void => {
    minX = Math.min(minX, q[0]);
    maxX = Math.max(maxX, q[0]);
    minY = Math.min(minY, q[1]);
    maxY = Math.max(maxY, q[1]);
  };
  extra.forEach(take);
  for (const p of prims) {
    take(startPoint(p));
    take(endPoint(p));
    if (p.kind === "arc") for (const t of crossings(p.t0, p.t1, HALF_PI)) take(arcPoint(p, t));
  }
  return { minX, maxX, minY, maxY };
}

/** The diagonal of the bounding box, the size used to choose "with" or "and". */
export function boundsDiagonal(prims: ReadonlyArray<Primitive>): number {
  const b = bounds(prims);
  return Math.hypot(b.maxX - b.minX, b.maxY - b.minY);
}

/** The furthest x runs backward along primitives: how far anything is undercut. */
export function backtrack(prims: ReadonlyArray<Primitive>): number {
  let maxX = -Infinity;
  let worst = 0;
  const take = (x: number): void => {
    worst = Math.max(worst, maxX - x);
    maxX = Math.max(maxX, x);
  };
  for (const p of prims) {
    take(startPoint(p)[0]);
    if (p.kind === "arc") for (const t of crossings(p.t0, p.t1, Math.PI)) take(arcPoint(p, t)[0]);
    take(endPoint(p)[0]);
  }
  return worst;
}

/** Points along a primitive, excluding its start point, for drawing and export. */
export function sampleAfterStart(p: Primitive): ReadonlyArray<Point> {
  if (p.kind === "line") return [p.to];
  const n = Math.max(2, Math.ceil(Math.abs(p.t1 - p.t0) / MAX_SAMPLE_STEP));
  const out: Array<Point> = [];
  for (let i = 1; i <= n; i++) out.push(arcPoint(p, p.t0 + ((p.t1 - p.t0) * i) / n));
  return out;
}

/** Points along a run of primitives, starting with its start point. */
export function samplePath(prims: ReadonlyArray<Primitive>, start: Point): ReadonlyArray<Point> {
  return [start, ...prims.flatMap(sampleAfterStart)];
}
