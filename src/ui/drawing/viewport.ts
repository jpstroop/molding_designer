import type { BoardLayout } from "../../core/geometry/board";
import { frac } from "../../core/units";
import type { Frame } from "../../core/geometry/svgPath";
import { toScreen } from "../../core/geometry/svgPath";
import type { GridWeights } from "./grid";
import { grid } from "./grid";

/**
 * The drawing's layout on screen: room around it in pixels and inches, its marks' sizes, and how
 * presses become drags on it and across the page.
 */
export const SCREEN_LAYOUT = {
  /** Room in pixels for the y labels on the left, and below the drawing for the x labels. */
  gutter: 30,
  /** Room in pixels above the drawing, before any room for touch knobs. */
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
  /** The radius of the ring marking a spot that can't be cut. */
  cutSpotRadius: 7,
  /** How far an element's label sits above its top. */
  elementLabelLift: 10,
  /**
   * The font sizes in pixels of an element's label, of a selected or held element's label, of the
   * chord label and of the 0,0 label.
   */
  elementLabelSize: 12,
  markedLabelSize: 13,
  chordLabelSize: 11,
  originLabelSize: 11,
  /**
   * The widths in ems of the characters the drawing's labels use, the widest each is drawn in the
   * fonts the style sheet names at their boldest label weight, and the width of any other character,
   * to estimate a label's width where the page can't measure it.
   */
  labelCharEms: {
    " ": 0.27,
    "0": 0.68,
    "1": 0.51,
    "2": 0.64,
    "3": 0.67,
    "4": 0.69,
    "5": 0.66,
    "6": 0.68,
    "7": 0.62,
    "8": 0.69,
    "9": 0.68,
    ",": 0.35,
    "(": 0.43,
    ")": 0.43,
    A: 0.73,
    B: 0.69,
    C: 0.74,
    F: 0.6,
    G: 0.76,
    H: 0.78,
    K: 0.71,
    L: 0.59,
    O: 0.79,
    Q: 0.79,
    R: 0.69,
    S: 0.67,
    V: 0.72,
    b: 0.65,
    c: 0.59,
    d: 0.65,
    h: 0.63,
    l: 0.29,
    o: 0.62,
    r: 0.44,
    s: 0.56,
    "⁄": 0.26,
    "″": 0.55,
    "℄": 0.67,
    "≈": 0.67,
    "−": 0.67,
  },
  labelOtherCharEm: 1,
  /**
   * How far a label's box reaches below its baseline, in ems: its characters draw nothing lower,
   * and with the least gap it clears the box the browser gives the text.
   */
  labelDescentEm: 0.1,
  /** The least room in pixels between two labels, or a label and a mark it keeps clear of. */
  labelGap: 2,
  /** The room in pixels between the selected element's label and its box and handles below it. */
  selectedLabelGap: 5,
  /** The room in pixels between labels laid out side by side, wider than a space in a label. */
  labelRowGap: 8,
  /**
   * How far a label moves up or down, and labels moved together right, at a time to keep clear,
   * and the most times they move each way.
   */
  labelRowStep: 15,
  labelShiftStep: 4,
  labelMaxMoves: 6,
  /** The room in pixels between a leader line's ends and its label and element. */
  leadGap: 2,
  /** Room between an element and its selection box, and around its box for pressing it. */
  boxPad: 6,
  hitPad: 6,
  /** Half the least width of the center line's drop target. */
  centerReach: 8,
  /** How far in pixels a mouse or pen, and a finger, moves before a press becomes a drag. */
  dragThreshold: 4,
  touchDragThreshold: 10,
  /** How long in milliseconds a finger holds a palette element still before it is dragged. */
  touchHoldMs: 250,
  /**
   * While dragging, how near in pixels the pointer comes to the edge of the page or of a scrolling
   * part of it before that scrolls, and the most it scrolls a frame, right at the edge.
   */
  edgeScrollReach: 48,
  edgeScrollStep: 20,
  /** The width of the invisible stroke pressed to take hold of an element, and for a finger. */
  hitStroke: 18,
  touchHitStroke: 32,
  /** The side of a resize handle for a mouse or pen. */
  handleSize: 10,
  /** How far the bar across a stopped handle reaches from its center, as a share of its size. */
  stopBarReach: 0.28,
  /** The width of a resize knob for a finger, and the room between it and the selection box. */
  touchKnobSize: 28,
  touchKnobGap: 4,
  /** The least travel in pixels of a finger resizing an element by a sixteenth of an inch. */
  touchResizeStepPx: 12,
} as const;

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
 * upward, so a finger can always see and press them.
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
  return {
    ppi,
    xl,
    xr,
    yb,
    yt,
    faceY: profile.endY,
    frame: { scale: ppi, ox: L.gutter - xl * ppi, oy: (yt + profile.endY) * ppi + top },
    above: 0,
    width: Math.round(L.gutter + (xr - xl) * ppi + L.right),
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
        const y = toScreen(f, m.from)[1];
        return {
          x: L.gutter - L.yLabelInset,
          y: y + L.yLabelDrop,
          text: frac(-m.at / 16),
          anchor: "end",
        };
      }),
    ],
  };
}
