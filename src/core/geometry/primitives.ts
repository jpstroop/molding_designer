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

function infoAt(p: Primitive, atEnd: boolean): EndInfo {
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

/** Tangent direction and curvature where a primitive starts, in walking order. */
export function startInfo(p: Primitive): EndInfo {
  return infoAt(p, false);
}

/** Tangent direction and curvature where a primitive ends, in walking order. */
export function endInfo(p: Primitive): EndInfo {
  return infoAt(p, true);
}

/** Moves a primitive by (dx, dy). */
export function translate(p: Primitive, dx: number, dy: number): Primitive {
  if (p.kind === "line") {
    return line([p.from[0] + dx, p.from[1] + dy], [p.to[0] + dx, p.to[1] + dy]);
  }
  return arc(p.cx + dx, p.cy + dy, p.rx, p.ry, p.t0, p.t1);
}

/** Reflects a primitive in the vertical line x = `axis`, keeping its direction of travel. */
export function reflectX(p: Primitive, axis: number): Primitive {
  if (p.kind === "line") return line([axis - p.from[0], p.from[1]], [axis - p.to[0], p.to[1]]);
  return arc(axis - p.cx, p.cy, p.rx, p.ry, Math.PI - p.t0, Math.PI - p.t1);
}

/** The same primitive travelled the other way. */
export function reversed(p: Primitive): Primitive {
  if (p.kind === "line") return line(p.to, p.from);
  return arc(p.cx, p.cy, p.rx, p.ry, p.t1, p.t0);
}

/** Reflects a primitive in the x axis (y becomes −y), keeping its direction of travel. */
export function flipY(p: Primitive): Primitive {
  if (p.kind === "line") return line([p.from[0], -p.from[1]], [p.to[0], -p.to[1]]);
  return arc(p.cx, -p.cy, p.rx, p.ry, -p.t0, -p.t1);
}

/** A run of one or more primitives, as every element's shape is. */
export type Run = readonly [Primitive, ...Primitive[]];

/** The last primitive of a run. */
export function lastOf(run: Run): Primitive {
  return run.slice(-1).reduce((_, p) => p, run[0]);
}

/** A run of the primitives `before`, then `last`. */
export function runEndingWith(before: ReadonlyArray<Primitive>, last: Primitive): Run {
  const [head, ...rest] = before;
  return head === undefined ? [last] : [head, ...rest, last];
}

/** A run with `f` applied to each primitive. */
export function mapRun(run: Run, f: (p: Primitive) => Primitive): Run {
  const [head, ...rest] = run;
  return [f(head), ...rest.map(f)];
}

/**
 * Turns a run of primitives to face the other way ("back"): reverses the order and
 * maps (x, y) to (W − x, y − Ye), where (W, Ye) is the run's end point.
 */
export function mirrorRun(run: Run): Run {
  const last = lastOf(run);
  const [w, ye] = endPoint(last);
  const turn = (p: Primitive): Primitive => {
    if (p.kind === "line") {
      return line([w - p.to[0], p.to[1] - ye], [w - p.from[0], p.from[1] - ye]);
    }
    return arc(w - p.cx, p.cy - ye, p.rx, p.ry, Math.PI - p.t1, Math.PI - p.t0);
  };
  return [turn(last), ...run.slice(0, -1).reverse().map(turn)];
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
