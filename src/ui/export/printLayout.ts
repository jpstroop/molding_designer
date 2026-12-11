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
  /** The printable width of a letter page with half-inch margins. */
  pageWidth: 7.5,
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

/** The width of the board's figure, with room for its dimensions, before rounding. */
export function figureWidth(board: BoardLayout): number {
  const { pad } = PRINT_LAYOUT;
  return pad.left + boardEnd(board) - board.left.start[0] + pad.right;
}
