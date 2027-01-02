import type { BoardLayout } from "../../core/geometry/board";

/** The printed template's layout, in inches unless a name says otherwise. */
export const PRINT_LAYOUT = {
  /** Room around the drawing for the dimension lines and labels. */
  pad: { left: 0.6, top: 0.3, right: 1.05, bottom: 0.75 },
  /** How far the wood is drawn below the deepest point, and the face past the profile. */
  below: 0.25,
  pastFace: 0.4,
  /** The labels' size. */
  font: 0.11,
  /** The printable area of an upright letter page with half-inch margins. */
  page: { width: 7.5, height: 10 },
  /** The room a fitted drawing's caption takes below it, and its not-to-scale note above it. */
  captionHeight: 0.2,
  noteHeight: 0.25,
  /** The gap between two drawings side by side. */
  pairGap: 1 / 3,
  /**
   * The element table: its text's size; the height of an element's row or the header's, of each
   * further line of sizes that wrap, and of a side heading's row; the gap between two columns; and
   * the room allowed for the browser rounding the columns' widths.
   */
  table: {
    font: 0.125,
    row: 0.216,
    line: 0.15,
    heading: 0.272,
    columnGap: 10 / 72,
    rounding: 0.001,
  },
  /** The size of a drawing's caption and of the table's line of notes, and a line's height. */
  noteFont: 1 / 9,
  noteLine: 0.134,
  /** The margins between the template's parts. */
  margins: {
    text: 6 / 72,
    belowHeading: 8 / 72,
    aboveFigure: 6 / 72,
    belowFigure: 10 / 72,
    aroundTable: 10 / 72,
  },
  /**
   * The heading: the size of the name, the height of a line of it and of the codes, the width of a
   * character of the codes, and the height of all the rest, with the calibration bar at full size
   * or the not-to-scale note when shrunk.
   */
  heading: {
    nameFont: 16 / 72,
    nameLine: 0.267,
    codeLine: 0.167,
    codeChar: 0.084,
    fullSize: 1.117,
    shrunk: 0.973,
  },
  /** Coordinates are rounded to this many parts of an inch. */
  precision: 10000,
  /** How far the grid runs past the board edge and above the highest point. */
  gridMargin: 0.25,
  /** The grid labels' size, and their gap from the grid. */
  gridFont: 0.075,
  gridGap: 0.05,
  /** How far the width's dimension line sits below the grid labels, and its label below it. */
  dimDrop: 0.15,
  dimLabelDrop: 0.2,
  /** How far the depth's dimension line sits right of the board, and its label right of it. */
  dimGap: 0.25,
  dimLabelGap: 0.1,
  /** The height of a line of a depth label on two, and the room left beside it for rounding. */
  dimLabelLine: 0.13,
  dimLabelRounding: 0.03,
  /** Half the length of the ticks that end a dimension line. */
  dimTick: 0.06,
  /** The 0,0 dot's radius, and its label's offset up and left. */
  originRadius: 0.025,
  originLabelGap: 0.05,
} as const;

/** A length in inches, rounded to the template's {@link PRINT_LAYOUT.precision}. */
export function printRound(v: number): number {
  return Math.round(v * PRINT_LAYOUT.precision) / PRINT_LAYOUT.precision;
}

/** Where the profile ends on the right: the board edge, or where a one-sided one meets the face. */
export function profileEnd({ left, right }: BoardLayout): number {
  return right === undefined ? left.endX : right.start[0];
}

/** Where the drawn board ends on the right: its right edge, or a little past a one-sided face. */
export function boardEnd(board: BoardLayout): number {
  return profileEnd(board) + (board.right === undefined ? PRINT_LAYOUT.pastFace : 0);
}

/** A width and a height on paper, in inches. */
export interface PaperSize {
  readonly width: number;
  readonly height: number;
}

/** The size of the board's figure at full size, with room for its dimensions. */
export function figureSize(board: BoardLayout): PaperSize {
  const { pad, below } = PRINT_LAYOUT;
  return {
    width: printRound(pad.left + boardEnd(board) - board.left.start[0] + pad.right),
    height: printRound(pad.top + board.rise + board.depth + below + pad.bottom),
  };
}
