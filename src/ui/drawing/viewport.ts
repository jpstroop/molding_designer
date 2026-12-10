import type { Board } from "../../core/geometry/board";
import { frac } from "../../core/units";
import type { Frame } from "../../core/geometry/svgPath";

/** Room for the y labels on the left, and below the drawing for the x labels. */
const GUTTER = 30;
const TOP = 6;
const RIGHT = 8;

/**
 * Room above the board face, in inches; constant so the face holds still on screen, unless a
 * two-sided board stands higher.
 */
const ABOVE_FACE = 0.5;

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
  profile: Pick<Board, "width" | "depth" | "endY" | "rise">,
  ppi: number,
): Viewport {
  const xl = -0.5;
  const xr = Math.max(Math.ceil((profile.width + 0.75) * 4) / 4, 2.5);
  const yb = -Math.max(Math.ceil((profile.depth + 0.5) * 4) / 4, 1);
  const yt = Math.max(Math.ceil((profile.rise + 0.25) * 4) / 4, ABOVE_FACE);
  return {
    ppi,
    xl,
    xr,
    yb,
    yt,
    faceY: profile.endY,
    frame: { scale: ppi, ox: GUTTER - xl * ppi, oy: (yt + profile.endY) * ppi + TOP },
    width: Math.round(GUTTER + (xr - xl) * ppi + RIGHT),
    height: Math.round((yt - yb) * ppi + TOP + GUTTER),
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
      labels.push({ x, y: Y(v.yb) + 18, text: frac(i / 16), anchor: "middle" });
    }
  }
  for (let j = Math.ceil(v.yb * 16); j <= Math.floor(v.yt * 16); j++) {
    const w = weight(j);
    const y = Y(j / 16);
    lines.push({ weight: w, x1: X(v.xl), y1: y, x2: X(v.xr), y2: y });
    if ((w === "gIn" || w === "g2") && j <= 0) {
      labels.push({ x: GUTTER - 4, y: y + 4, text: frac(-j / 16), anchor: "end" });
    }
  }
  lines.sort((a, b) => RANK[a.weight] - RANK[b.weight]);
  return { lines, labels };
}
