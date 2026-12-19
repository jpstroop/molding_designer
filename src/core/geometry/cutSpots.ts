import { ANGLES } from "../config";
import { CONFIG } from "../config";
import type { Side } from "../sides";
import type { BoardLayout } from "./board";
import type { Profile } from "./build";
import type { Wall } from "./build";
import type { EndInfo } from "./primitives";
import type { Point } from "./primitives";
import type { Primitive } from "./primitives";
import { bounds } from "./primitives";
import { endInfo } from "./primitives";
import { endPoint } from "./primitives";
import { line } from "./primitives";
import { reversed } from "./primitives";
import { startInfo } from "./primitives";

/**
 * How a spot fails: `cannotCut` where two straight walls meet with nothing between them, a wall
 * with no wood in it or a groove with no width; `featherEdge` where a curve is one of the two,
 * leaving a sliver of wood that thins to nothing.
 */
export type CutSpotLevel = "cannotCut" | "featherEdge";

/**
 * What lies between the two vertical lines at a spot: `wood` where the outline runs up and back
 * down, `groove` where it runs down and back up.
 */
export type CutSpotGap = "wood" | "groove";

/** The element a spot belongs to: element `index` of a side, innermost first, or the center one. */
export type CutSpotOwner =
  { readonly place: Side; readonly index: number } | { readonly place: "center" };

/** A place where the outline turns straight back on itself, so no plane can cut it as drawn. */
export interface CutSpot {
  readonly level: CutSpotLevel;
  readonly gap: CutSpotGap;
  /** Where the outline turns back, in board coordinates. */
  readonly at: Point;
  /**
   * The element the spot belongs to; on the center line between two sides with nothing between
   * them, the innermost element of each, left first.
   */
  readonly owners: readonly [CutSpotOwner, ...CutSpotOwner[]];
}

interface Piece {
  readonly p: Primitive;
  readonly owner: CutSpotOwner;
}

const CENTER: CutSpotOwner = { place: "center" };

function wallLine(w: Wall): Primitive {
  return line([w.x, w.y1], [w.x, w.y2]);
}

/** A side's outline from its board edge inward, each piece with its element; steps are theirs. */
function sidePieces(profile: Profile, side: Side): Array<Piece> {
  const steps = new Map(profile.walls.filter((w) => !w.face).map((w) => [w.k, wallLine(w)]));
  const face = profile.walls.find((w) => w.face);
  const pieces = profile.segments
    .map((run, index): ReadonlyArray<Piece> => {
      const owner: CutSpotOwner = { place: side, index };
      const step = steps.get(index);
      const own = run.map((p) => ({ p, owner }));
      return step === undefined ? own : [...own, { p: step, owner }];
    })
    .reverse()
    .flat();
  return face === undefined
    ? pieces
    : [...pieces, { p: wallLine(face), owner: { place: side, index: 0 } }];
}

/** +1 for a tangent straight up, −1 straight down, 0 for anything else. */
function vertical(info: EndInfo): number {
  return Math.abs(Math.cos(info.phi)) <= ANGLES.verticalSine ? Math.sign(Math.sin(info.phi)) : 0;
}

function pieceWidth(p: Primitive): number {
  const box = bounds([p]);
  return box.maxX - box.minX;
}

function owners(a: CutSpotOwner, b: CutSpotOwner): CutSpot["owners"] {
  if (a.place === "center") return [b];
  if (b.place === "center") return [a];
  if (a.place !== b.place) return [a, b];
  return [a.index <= b.index ? a : b];
}

function spot(a: Piece, b: Piece, rising: number): CutSpot {
  return {
    level: a.p.kind === "line" && b.p.kind === "line" ? "cannotCut" : "featherEdge",
    gap: rising > 0 ? "wood" : "groove",
    at: endPoint(a.p),
    owners: owners(a.owner, b.owner),
  };
}

/**
 * Each place along the pieces where one ends vertically and a later one starts vertically the
 * other way, with less than {@link CONFIG.minCutWidth} across between them.
 */
function turnsBack(pieces: ReadonlyArray<Piece>): ReadonlyArray<CutSpot> {
  const out: Array<CutSpot> = [];
  let open: { readonly piece: Piece; readonly rising: number } | undefined;
  let gap = 0;
  for (const piece of pieces) {
    if (open !== undefined) {
      const turn = vertical(startInfo(piece.p));
      if (turn === -open.rising) out.push(spot(open.piece, piece, open.rising));
      gap += pieceWidth(piece.p);
      if (turn !== 0 || gap >= CONFIG.minCutWidth) open = undefined;
    }
    const rising = vertical(endInfo(piece.p));
    if (rising !== 0) {
      open = { piece, rising };
      gap = 0;
    }
  }
  return out;
}

/**
 * The spots on a board that can't be cut as drawn: wherever the outline runs straight up and then
 * straight back down, or down and back up, with less than {@link CONFIG.minCutWidth} between. The
 * check walks the whole cut surface, both sides and the center element, but not the board edges, so
 * an element that starts straight down at an edge is clean. A quirk carried on a convex arc is
 * clean too, since the arc gives the groove its width (Whelan pp. 395–96).
 */
export function findCutSpots(board: BoardLayout): ReadonlyArray<CutSpot> {
  // INTERPRETATION: no iron reaches the bottom of a groove with no width, and wood with no
  // thickness breaks away; at a board edge the sliver breaks off to the edge, leaving nearly what
  // is drawn, so the edges aren't checked.
  const left = sidePieces(board.left, "left");
  if (board.right === undefined) return turnsBack(left);
  const right = sidePieces(board.right, "right")
    .reverse()
    .map(({ p, owner }) => ({ p: reversed(p), owner }));
  return turnsBack([...left, ...board.center.map((p) => ({ p, owner: CENTER })), ...right]);
}
