import type { BoardLayout } from "../../core/geometry/board";
import type { Point } from "../../core/geometry/primitives";
import { frac } from "../../core/units";
import type { Frame } from "../../core/geometry/svgPath";
import { toScreen } from "../../core/geometry/svgPath";
import type { GridWeights } from "./grid";
import { grid } from "./grid";
import { estimateLabel } from "./labelMetric";
import { SCREEN_LAYOUT } from "./screenLayout";

/**
 * The scale slider's range and step, and the scale a session starts at where the drawing's width
 * allows, or above it where there is more room, in pixels per inch.
 */
export const ZOOM = { min: 64, max: 384, step: 16, initial: 192 } as const;

const L = SCREEN_LAYOUT;

function reach(size: number, room: number, least: number): number {
  const n = L.extentDivisions;
  return Math.max(Math.ceil((size + room) * n) / n, least);
}

/** The width in pixels of the grid label `halves` half inches from its origin. */
function gridLabelWidth(halves: number): number {
  return estimateLabel(frac(halves / 2), L.gridLabelSize).width;
}

/** The room left of a drawing reaching down to `yb`, so the widest of its y labels shows whole. */
function yLabelRoom(yb: number): number {
  let widest = 0;
  for (let n = Math.floor(-yb * 2); n >= 0; n--) widest = Math.max(widest, gridLabelWidth(n));
  return Math.max(L.gutter, Math.ceil(widest) + L.yLabelInset);
}

/** The room right of a drawing reaching across to `xr`, so its last x label shows whole. */
function xLabelRoom(xr: number, ppi: number): number {
  const last = Math.floor(xr * 2);
  return Math.max(L.right, Math.ceil(gridLabelWidth(last) / 2 - (xr - last / 2) * ppi));
}

/**
 * The drawing's extents and its size and frame in pixels. The extents are measured from the board
 * face (y = 0 at the face, negative below it), so the face stays at the same height on screen
 * whatever the steps do. The frame maps the core's coordinates to pixels.
 */
export interface Viewport {
  readonly ppi: number;
  readonly xl: number;
  readonly xr: number;
  /** Bottom of the drawing, below the face. */
  readonly yb: number;
  /** Top of the drawing, above the face. */
  readonly yt: number;
  /** The face's height in the core's coordinates. */
  readonly faceY: number;
  readonly frame: Frame;
  /**
   * Room in pixels shown above y = 0, for labels moved up out of the drawing; the width and height
   * count it, and any room right of the drawing for them.
   */
  readonly above: number;
  readonly width: number;
  readonly height: number;
}

/** Grid weights from the 1⁄16″ lines up to the inch lines. */
export type GridWeight = "g16" | "g8" | "g4" | "g2" | "gIn";

/** One grid line in pixels. */
export interface GridLine {
  readonly weight: GridWeight;
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
}

/** One grid label in pixels. */
export interface GridLabel {
  readonly x: number;
  readonly y: number;
  readonly text: string;
  readonly anchor: "middle" | "end";
}

/**
 * The extents that fit a profile with room around it, at `ppi` pixels per inch, with the board
 * face a fixed distance from the top: a deeper profile makes the drawing taller below the face.
 * For a `coarse` pointer the drawing leaves room above for the knobs of an element that grows
 * upward, so a finger can always see and press them. The room on the left and right is enough for
 * every grid label to show whole.
 */
export function viewport(
  profile: Pick<BoardLayout, "width" | "depth" | "endY" | "rise">,
  ppi: number,
  coarse: boolean,
): Viewport {
  const top = coarse ? L.top + L.boxPad + L.touchKnobGap + L.touchKnobSize : L.top;
  const xl = -L.leftOfEdge;
  const xr = reach(profile.width, L.rightRoom, L.minRight);
  const yb = -reach(profile.depth, L.belowRoom, L.minBelow);
  const yt = reach(profile.rise, L.aboveRoom, L.minAbove);
  const left = yLabelRoom(yb);
  return {
    ppi,
    xl,
    xr,
    yb,
    yt,
    faceY: profile.endY,
    frame: { scale: ppi, ox: left - xl * ppi, oy: (yt + profile.endY) * ppi + top },
    above: 0,
    width: Math.round(left + (xr - xl) * ppi + xLabelRoom(xr, ppi)),
    height: Math.round((yt - yb) * ppi + top + L.gutter),
  };
}

/** The room for the drawing on the page, in pixels. */
export interface DrawingRoom {
  readonly width: number;
  readonly height: number;
}

/**
 * The scale that fits a profile, with the room around it, to `room`: the largest on the slider's
 * steps at which all of it shows. Where the height would call for less than the scale a session
 * starts at, or than the largest below that which fits across, it is that scale instead, and never
 * less than the slider's least. For a `coarse` pointer the drawing is taller, as in
 * {@link viewport}.
 */
export function fittingScale(
  profile: Pick<BoardLayout, "width" | "depth" | "endY" | "rise">,
  room: DrawingRoom,
  coarse: boolean,
): number {
  const fits = (ppi: number, height: number): boolean => {
    const v = viewport(profile, ppi, coarse);
    return v.width <= room.width && v.height <= height;
  };
  let least: number = ZOOM.initial;
  while (least > ZOOM.min && !fits(least, Infinity)) least -= ZOOM.step;
  let fit: number = ZOOM.max;
  while (fit > least && !fits(fit, room.height)) fit -= ZOOM.step;
  return fit;
}

/** The scale on the slider's steps nearest `ppi`, in its range. */
export function steppedScale(ppi: number): number {
  const stepped = ZOOM.min + Math.round((ppi - ZOOM.min) / ZOOM.step) * ZOOM.step;
  return Math.min(ZOOM.max, Math.max(ZOOM.min, stepped));
}

/** The x in inches under a pixel column. */
export function inchesAt(v: Pick<Viewport, "frame">, px: number): number {
  return (px - v.frame.ox) / v.frame.scale;
}

/** The point of the profile under a pixel of the drawing, measured from the drawing's top left. */
export function pointAt(v: Pick<Viewport, "frame" | "above">, [px, py]: Point): Point {
  return [inchesAt(v, px), (v.frame.oy + v.above - py) / v.frame.scale];
}

/** The pixel of the drawing, measured from its top left, that shows `p`: {@link pointAt} undone. */
export function pixelAt(v: Pick<Viewport, "frame" | "above">, p: Point): Point {
  const [x, y] = toScreen(v.frame, p);
  return [x, y + v.above];
}

function weight(sixteenths: number): GridWeight {
  const m = ((sixteenths % 16) + 16) % 16;
  if (m === 0) return "gIn";
  if (m % 8 === 0) return "g2";
  if (m % 4 === 0) return "g4";
  return m % 2 === 0 ? "g8" : "g16";
}

const WEIGHTS: GridWeights<GridWeight> = {
  of: weight,
  rank: { g16: 0, g8: 1, g4: 2, g2: 3, gIn: 4 },
};

/**
 * Grid lines every 1⁄16″ from the board edge and the board face, lightest first so heavier lines
 * draw on top. Inch and 1⁄2″ labels give the distance from the edge across the bottom and the depth
 * below the face down the left.
 */
export function screenGrid(v: Viewport): {
  readonly lines: ReadonlyArray<GridLine>;
  readonly labels: ReadonlyArray<GridLabel>;
} {
  const f = v.frame;
  const extent = { x0: v.xl, x1: v.xr, y0: v.faceY + v.yb, y1: v.faceY + v.yt };
  const marks = grid([0, v.faceY], extent, WEIGHTS);
  const lines = marks.map((m): GridLine => {
    const [x1, y1] = toScreen(f, m.from);
    const [x2, y2] = toScreen(f, m.to);
    return { weight: m.weight, x1, y1, x2, y2 };
  });
  const labelled = marks
    .filter((m) => m.weight === "gIn" || m.weight === "g2")
    .sort((a, b) => a.at - b.at);
  const across = labelled.filter((m) => m.axis === "x");
  const down = labelled.filter((m) => m.axis === "y" && m.at <= 0);
  return {
    lines,
    labels: [
      ...across.map((m): GridLabel => {
        const [x, y] = toScreen(f, m.from);
        return { x, y: y + L.xLabelDrop, text: frac(m.at / 16), anchor: "middle" };
      }),
      ...down.map((m): GridLabel => {
        const [x, y] = toScreen(f, m.from);
        return {
          x: x - L.yLabelInset,
          y: y + L.yLabelDrop,
          text: frac(-m.at / 16),
          anchor: "end",
        };
      }),
    ],
  };
}
