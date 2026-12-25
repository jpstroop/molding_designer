import { CONFIG } from "../../core/config";
import type { Point } from "../../core/geometry/primitives";

/** Where a grid's lines run, in the core's coordinates: across x0 to x1 and up y0 to y1. */
export interface GridExtent {
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
}

/** How a grid weighs its lines: the weight of the line n sixteenths from the origin, and its rank. */
export interface GridWeights<W extends string> {
  readonly of: (sixteenths: number) => W;
  readonly rank: Readonly<Record<W, number>>;
}

/**
 * One grid line in the core's coordinates: an `x` line runs up at `at` sixteenths across from the
 * origin, a `y` line across at `at` sixteenths above it.
 */
export interface GridMark<W extends string> {
  readonly axis: "x" | "y";
  readonly at: number;
  readonly weight: W;
  readonly from: Point;
  readonly to: Point;
}

/** A grid's lines in an inch: one every 1⁄16″. */
export const LINES_PER_INCH = 16;

function first(offset: number): number {
  return Math.ceil(offset * LINES_PER_INCH - CONFIG.eps);
}

function last(offset: number): number {
  return Math.floor(offset * LINES_PER_INCH + CONFIG.eps);
}

/**
 * Grid lines every 1⁄16″ from `origin` across the extent, lightest first so heavier lines draw on
 * top. A line within floating-point slack of the extent's edge is kept.
 */
export function grid<W extends string>(
  origin: Point,
  extent: GridExtent,
  weights: GridWeights<W>,
): ReadonlyArray<GridMark<W>> {
  const [ox, oy] = origin;
  const marks: Array<GridMark<W>> = [];
  for (let i = first(extent.x0 - ox); i <= last(extent.x1 - ox); i++) {
    const x = ox + i / LINES_PER_INCH;
    marks.push({
      axis: "x",
      at: i,
      weight: weights.of(i),
      from: [x, extent.y0],
      to: [x, extent.y1],
    });
  }
  for (let j = first(extent.y0 - oy); j <= last(extent.y1 - oy); j++) {
    const y = oy + j / LINES_PER_INCH;
    marks.push({
      axis: "y",
      at: j,
      weight: weights.of(j),
      from: [extent.x0, y],
      to: [extent.x1, y],
    });
  }
  return marks.sort((a, b) => weights.rank[a.weight] - weights.rank[b.weight]);
}
