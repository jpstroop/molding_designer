import type { BoardLayout } from "../../core/geometry/board";
import { frac } from "../../core/units";
import type { Frame } from "../../core/geometry/svgPath";

/** The drawing's layout on screen: room around it in pixels and inches, and its marks' sizes. */
export const SCREEN_LAYOUT = {
  /** Room in pixels for the y labels on the left, and below the drawing for the x labels. */
  gutter: 30,
  /** Room in pixels above the drawing. */
  top: 6,
  /** Room in pixels right of the drawing. */
  right: 8,
  /** How far the drawing reaches left of the board edge, in inches. */
  leftOfEdge: 0.5,
  /** Room right of the profile, below its deepest point and above its highest, in inches. */
  rightRoom: 0.75,
  belowRoom: 0.5,
  aboveRoom: 0.25,
  /** The drawing's least reach right of the board edge and below the face, in inches. */
  minRight: 2.5,
  minBelow: 1,
  /**
   * The least room above the board face, in inches; constant so the face holds still on screen,
   * unless a two-sided board stands higher.
   */
  minAbove: 0.5,
  /** The extents round up to a whole number of these divisions of an inch. */
  extentDivisions: 4,
  /** How far the x labels sit below the drawing, and the y labels left of and below their lines. */
  xLabelDrop: 18,
  yLabelInset: 4,
  yLabelDrop: 4,
  /** The chord label's offset from the chord's midpoint. */
  chordLabelDx: 8,
  chordLabelDy: 16,
  /** The 0,0 dot's radius, and its label's offset up and left. */
  originRadius: 3.5,
  originLabelGap: 6,
  /** The radius of the dots marking element ends. */
  endRadius: 3,
  /** The decimal places to which element ends on screen count as the same point. */
  endPrecision: 1,
  /** How far an element's label sits above its top. */
  elementLabelLift: 10,
  /** Room between an element and its selection box, and around its box for pressing it. */
  boxPad: 6,
  hitPad: 6,
  /** Half the least width of the center line's drop target. */
  centerReach: 8,
  /** The side of a resize handle. */
  handleSize: 10,
} as const;

/** The scale slider's range and step, and the scale a session starts at, in pixels per inch. */
export const ZOOM = { min: 64, max: 384, step: 16, initial: 192 } as const;

const L = SCREEN_LAYOUT;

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
 */
export function viewport(
  profile: Pick<BoardLayout, "width" | "depth" | "endY" | "rise">,
  ppi: number,
): Viewport {
  const n = L.extentDivisions;
  const xl = -L.leftOfEdge;
  const xr = Math.max(Math.ceil((profile.width + L.rightRoom) * n) / n, L.minRight);
  const yb = -Math.max(Math.ceil((profile.depth + L.belowRoom) * n) / n, L.minBelow);
  const yt = Math.max(Math.ceil((profile.rise + L.aboveRoom) * n) / n, L.minAbove);
  return {
    ppi,
    xl,
    xr,
    yb,
    yt,
    faceY: profile.endY,
    frame: { scale: ppi, ox: L.gutter - xl * ppi, oy: (yt + profile.endY) * ppi + L.top },
    width: Math.round(L.gutter + (xr - xl) * ppi + L.right),
    height: Math.round((yt - yb) * ppi + L.top + L.gutter),
  };
}

/** The x in inches under a pixel column. */
export function inchesAt(v: Viewport, px: number): number {
  return (px - v.frame.ox) / v.ppi;
}

function weight(sixteenths: number): GridWeight {
  const m = ((sixteenths % 16) + 16) % 16;
  if (m === 0) return "gIn";
  if (m % 8 === 0) return "g2";
  if (m % 4 === 0) return "g4";
  return m % 2 === 0 ? "g8" : "g16";
}

const RANK: Readonly<Record<GridWeight, number>> = { g16: 0, g8: 1, g4: 2, g2: 3, gIn: 4 };

/**
 * Grid lines every 1⁄16″ from the board edge and the board face, lightest first so heavier lines
 * draw on top. Inch and 1⁄2″ labels give the distance from the edge across the bottom and the depth
 * below the face down the left.
 */
export function grid(v: Viewport): {
  readonly lines: ReadonlyArray<GridLine>;
  readonly labels: ReadonlyArray<GridLabel>;
} {
  const { frame: f } = v;
  const X = (x: number): number => f.ox + x * f.scale;
  const Y = (y: number): number => f.oy - (y + v.faceY) * f.scale;
  const lines: Array<GridLine> = [];
  const labels: Array<GridLabel> = [];
  for (let i = Math.ceil(v.xl * 16); i <= Math.floor(v.xr * 16); i++) {
    const w = weight(i);
    const x = X(i / 16);
    lines.push({ weight: w, x1: x, y1: Y(v.yt), x2: x, y2: Y(v.yb) });
    if (w === "gIn" || w === "g2") {
      labels.push({ x, y: Y(v.yb) + L.xLabelDrop, text: frac(i / 16), anchor: "middle" });
    }
  }
  for (let j = Math.ceil(v.yb * 16); j <= Math.floor(v.yt * 16); j++) {
    const w = weight(j);
    const y = Y(j / 16);
    lines.push({ weight: w, x1: X(v.xl), y1: y, x2: X(v.xr), y2: y });
    if ((w === "gIn" || w === "g2") && j <= 0) {
      labels.push({
        x: L.gutter - L.yLabelInset,
        y: y + L.yLabelDrop,
        text: frac(-j / 16),
        anchor: "end",
      });
    }
  }
  lines.sort((a, b) => RANK[a.weight] - RANK[b.weight]);
  return { lines, labels };
}
