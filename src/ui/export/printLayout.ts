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
  /** The gap between two fitted drawings side by side. */
  pairGap: 1 / 3,
  /**
   * The element table when the drawings are fitted: the height of an element's row or the header's,
   * of each further line of sizes that wrap, and of a side heading's row; the room around the table
   * with the closing line under it; the usual width of a character of each column; and the width of
   * the numbers and of the gaps between columns.
   */
  table: {
    row: 0.22,
    line: 0.15,
    heading: 0.28,
    margins: 0.45,
    labelChar: 0.072,
    codeChar: 0.078,
    sizesChar: 0.052,
    otherColumns: 0.58,
  },
  /**
   * The heading above fitted drawings: the height of a line of the name and of the codes, a
   * generous width for a character of each, and the height of all the rest, with the calibration
   * bar at full size or the not-to-scale note when shrunk.
   */
  heading: {
    nameLine: 0.267,
    nameChar: 0.135,
    codeLine: 0.167,
    codeChar: 0.084,
    fullSize: 1.228,
    shrunk: 1.056,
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

/** Where the drawn board ends on the right: its right edge, or a little past a one-sided face. */
export function boardEnd(board: BoardLayout): number {
  return board.right === undefined ? board.left.endX + PRINT_LAYOUT.pastFace : board.right.start[0];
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
