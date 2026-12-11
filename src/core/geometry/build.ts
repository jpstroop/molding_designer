import { CONFIG } from "../config";
import type { ProfileElement } from "../element";
import { toDegrees } from "./angles";
import { elementShape } from "./elements";
import type { EndInfo } from "./primitives";
import type { Point } from "./primitives";
import type { Primitive } from "./primitives";
import { bounds } from "./primitives";
import { startInfo } from "./primitives";
import { endInfo } from "./primitives";
import { lastOf } from "./primitives";
import { mapRun } from "./primitives";
import type { Run } from "./primitives";
import { endPoint } from "./primitives";
import { line } from "./primitives";
import { translate } from "./primitives";

/** A vertical wall: a step between elements, or the wall closing the cut at the board face. */
export interface Wall {
  /** The element whose inner end the wall stands at. */
  readonly k: number;
  readonly face: boolean;
  readonly x: number;
  readonly y1: number;
  readonly y2: number;
}

/** Tangents at both ends of an element, in walking order (edge side first). */
export interface ElementEnds {
  readonly start: EndInfo;
  readonly end: EndInfo;
}

/** A built profile: x inward from the board edge and y up, in inches. */
export interface Profile {
  /** Each element's primitives, indexed like the elements (innermost first). */
  readonly segments: ReadonlyArray<Run>;
  /** The whole outline from the board edge inward, walls included. */
  readonly path: ReadonlyArray<Primitive>;
  /** Where the outline leaves the board edge. */
  readonly start: Point;
  readonly ends: ReadonlyArray<ElementEnds>;
  readonly walls: ReadonlyArray<Wall>;
  /** Horizontal width from the board edge to where the profile meets the face. */
  readonly width: number;
  /** Depth from the face to the lowest point. */
  readonly depth: number;
  /** Where the profile meets the board face. */
  readonly endX: number;
  readonly endY: number;
  /** Straight line from where the profile leaves the board edge to where it meets the face. */
  readonly chord: number;
  /** The chord's angle above horizontal, in degrees. */
  readonly chordAngleDeg: number;
  /** How far the profile's highest point lifts the face above where the innermost step puts it. */
  readonly faceGap: number;
  /** The innermost element has a positive step, which is ignored. */
  readonly raisedInner: boolean;
}

/** A wall moved to stand at `x`, raised by `dy`. */
export function moveWall(w: Wall, x: number, dy: number): Wall {
  return { ...w, x, y1: w.y1 + dy, y2: w.y2 + dy };
}

/** How a profile is built: `open` for one side of a two-sided board. */
export interface BuildOptions {
  readonly open?: boolean;
}

/**
 * Builds a profile walking from the board edge inward: after element k (k ≥ 1),
 * the next starts at y_end − step_k. Then shifts it so its lowest point is y = 0. An `open`
 * profile is one side of a two-sided board: it ends where its innermost step puts
 * the center, raised or dropped, with no face wall up to its highest point.
 */
export function buildProfile(
  elements: ReadonlyArray<ProfileElement>,
  { open = false }: BuildOptions = {},
): Profile {
  const n = elements.length;
  const segments: Array<Run> = new Array<Run>(n);
  const ends: Array<ElementEnds> = new Array<ElementEnds>(n);
  const path: Array<Primitive> = [];
  const walls: Array<Wall> = [];
  let x = 0;
  let y = 0;
  let prev: Primitive | undefined;
  for (const [i, e] of [...elements].reverse().entries()) {
    const k = n - 1 - i;
    const local = elementShape(e, prev);
    const last = lastOf(local);
    const abs = mapRun(local, (p) => translate(p, x, y));
    segments[k] = abs;
    path.push(...abs);
    ends[k] = { start: startInfo(local[0]), end: endInfo(last) };
    const [lx, ly] = endPoint(last);
    prev = translate(last, -lx, -ly);
    x += lx;
    y += ly;
    if (k > 0 && Math.abs(e.step) > CONFIG.eps) {
      walls.push({ k, face: false, x, y1: y, y2: y - e.step });
      path.push(line([x, y], [x, y - e.step]));
      y -= e.step;
      prev = undefined;
    }
  }
  const box = bounds(path, [[0, 0]]);
  const step0 = elements[0]?.step ?? 0;
  const faceBase = y - (open ? step0 : Math.min(step0, 0));
  const face = open ? faceBase : Math.max(faceBase, box.maxY);
  if (n > 0 && Math.abs(face - y) > CONFIG.eps) {
    walls.push({ k: 0, face: true, x, y1: y, y2: face });
    path.push(line([x, y], [x, face]));
  }
  const sx = Math.max(-box.minX, 0);
  const sy = 0 - box.minY;
  return {
    segments: segments.map((s) => mapRun(s, (p) => translate(p, sx, sy))),
    path: path.map((p) => translate(p, sx, sy)),
    start: [sx, sy],
    ends,
    walls: walls.map((w) => moveWall(w, w.x + sx, sy)),
    width: x + sx,
    depth: face - box.minY,
    endX: x + sx,
    endY: face + sy,
    chord: Math.hypot(x, face),
    chordAngleDeg: toDegrees(Math.atan2(face, x)),
    faceGap: face - faceBase,
    raisedInner: !open && step0 > CONFIG.eps,
  };
}
