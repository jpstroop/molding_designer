import type { ProfileElement } from "../element";
import type { Profile } from "./build";
import type { Wall } from "./build";
import { hasCenter } from "../sides";
import { buildProfile } from "./build";
import { elementShape } from "./elements";
import type { Point } from "./primitives";
import type { Primitive } from "./primitives";
import { bounds } from "./primitives";
import { endPoint } from "./primitives";
import { line } from "./primitives";
import { reflectX } from "./primitives";
import { reversed } from "./primitives";
import { translate } from "./primitives";
import { mapRun } from "./primitives";

/**
 * A board with its profile on the left edge and, for a two-sided profile, a second profile on the
 * right edge with a symmetric element on the center line between them.
 */
export interface BoardLayout {
  readonly left: Profile;
  /** The right side in board coordinates, mirrored so its board edge is on the right. */
  readonly right: Profile | undefined;
  /** The center element's outline in board coordinates; empty for none or a fillet of no width. */
  readonly center: ReadonlyArray<Primitive>;
  /** From the left board edge to the right one, or to where the left profile meets the face. */
  readonly width: number;
  /** Depth from the face to the lowest point. */
  readonly depth: number;
  /** How far the highest point stands above the face; 0 for a one-sided board. */
  readonly rise: number;
  /** The face's height in board coordinates: where the center element's ends sit. */
  readonly endY: number;
}

function placeWall(w: Wall, axis: number, dy: number): Wall {
  return { ...w, x: axis - w.x, y1: w.y1 + dy, y2: w.y2 + dy };
}

function place(p: Primitive, axis: number, dy: number): Primitive {
  return translate(reflectX(p, axis), 0, dy);
}

function centerShape(c: ProfileElement): ReadonlyArray<Primitive> {
  if (!hasCenter(c)) return [];
  return c.type === "fillet" ? [line([0, 0], [c.w, 0])] : elementShape(c, undefined);
}

/**
 * Lays out a board from the left side's elements and, for a two-sided profile, the right side's
 * and the center element. Each side is built open, as if its board edge were on the left; the
 * center element starts where the left side ends, and the right side is mirrored so its edge is
 * on the right, raised or lowered so its inner end meets the center element's other end.
 */
export function buildBoard(
  left: ReadonlyArray<ProfileElement>,
  right: ReadonlyArray<ProfileElement> | undefined,
  center: ProfileElement,
): BoardLayout {
  if (right === undefined) {
    const p = buildProfile(left);
    return {
      left: p,
      right: undefined,
      center: [],
      width: p.width,
      depth: p.depth,
      rise: 0,
      endY: p.endY,
    };
  }
  const l = buildProfile(left, { open: true });
  const r = buildProfile(right, { open: true });
  const local = centerShape(center);
  const last = local[local.length - 1];
  const cw = last === undefined ? 0 : endPoint(last)[0];
  const shape = local.map((p) => translate(p, l.endX, l.endY));
  const axis = l.endX + cw + r.endX;
  const dy = l.endY - r.endY;
  const start: Point = [axis - r.start[0], r.start[1] + dy];
  const placed: Profile = {
    ...r,
    segments: r.segments.map((s) => mapRun(s, (p) => place(p, axis, dy))),
    path: r.path.map((p) => place(p, axis, dy)),
    start,
    walls: r.walls.map((w) => placeWall(w, axis, dy)),
    endX: axis - r.endX,
    endY: l.endY,
  };
  const box = bounds([...l.path, ...shape, ...placed.path], [l.start, start]);
  return {
    left: l,
    right: placed,
    center: shape,
    width: start[0],
    depth: l.endY - box.minY,
    rise: Math.max(box.maxY - l.endY, 0),
    endY: l.endY,
  };
}

/**
 * The board's cut surface from the left edge to the right one: the left profile, the center
 * element, and the right profile travelled from its inner end out to its edge. Undefined for a
 * one-sided board, whose face runs on past the profile.
 */
export function boardOutline(b: BoardLayout): ReadonlyArray<Primitive> | undefined {
  if (b.right === undefined) return undefined;
  return [...b.left.path, ...b.center, ...[...b.right.path].reverse().map(reversed)];
}
