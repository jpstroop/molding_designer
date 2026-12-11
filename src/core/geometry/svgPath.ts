import type { Arc } from "./primitives";
import type { Point } from "./primitives";
import type { Primitive } from "./primitives";
import { arcPoint } from "./primitives";
import { startPoint } from "./primitives";

/** A uniform map from inches to screen pixels, with y flipped: X = ox + x·s, Y = oy − y·s. */
export interface Frame {
  readonly scale: number;
  readonly ox: number;
  readonly oy: number;
}

/** A point in screen pixels. */
export function toScreen(f: Frame, p: Point): Point {
  return [f.ox + p[0] * f.scale, f.oy - p[1] * f.scale];
}

function xy(f: Frame, x: number, y: number): string {
  return `${(f.ox + x * f.scale).toFixed(2)} ${(f.oy - y * f.scale).toFixed(2)}`;
}

function arcTo(f: Frame, p: Arc, t0: number, t1: number): string {
  const rx = (p.rx * f.scale).toFixed(2);
  const ry = (p.ry * f.scale).toFixed(2);
  const sweep = t1 > t0 ? 0 : 1;
  const [x, y] = arcPoint(p, t1);
  return `A${rx} ${ry} 0 0 ${sweep} ${xy(f, x, y)}`;
}

function command(f: Frame, p: Primitive): string {
  switch (p.kind) {
    case "line":
      return `L${xy(f, p.to[0], p.to[1])}`;
    case "arc": {
      if (Math.abs(p.t1 - p.t0) <= Math.PI / 2) return arcTo(f, p, p.t0, p.t1);
      const mid = (p.t0 + p.t1) / 2;
      return `${arcTo(f, p, p.t0, mid)} ${arcTo(f, p, mid, p.t1)}`;
    }
  }
}

/**
 * SVG path data for a run of primitives starting at `start`, drawn exactly with elliptical arc
 * commands. The y flip turns the core's counterclockwise (increasing t) into a counterclockwise
 * turn on screen, which is SVG's sweep flag 0.
 */
export function pathData(f: Frame, prims: ReadonlyArray<Primitive>, start: Point): string {
  return `M${xy(f, start[0], start[1])} ${pathCommands(f, prims)}`;
}

/** SVG path data for a run of primitives from its own start, or "" for an empty run. */
export function runData(f: Frame, prims: ReadonlyArray<Primitive>): string {
  const first = prims[0];
  return first === undefined ? "" : pathData(f, prims, startPoint(first));
}

/** The drawing commands for a run of primitives, continuing from the current point. */
export function pathCommands(f: Frame, prims: ReadonlyArray<Primitive>): string {
  return prims.map((p) => command(f, p)).join(" ");
}

/** A point as an SVG line-to command. */
export function lineTo(f: Frame, p: Point): string {
  return `L${xy(f, p[0], p[1])}`;
}

/** SVG path data for a polyline through `points`. */
export function polylineData(f: Frame, points: ReadonlyArray<Point>): string {
  return points.map((p, i) => `${i === 0 ? "M" : "L"}${xy(f, p[0], p[1])}`).join(" ");
}
