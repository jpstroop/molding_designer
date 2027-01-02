import type { BoardLayout } from "../../core/geometry/board";
import { markedFrac32 } from "../../core/units";
import type { OverallSize } from "../summary/dimensions";
import { profileEnd } from "./printLayout";

/**
 * The overall width and depth as the printed sheet gives them, to the nearest thirty-second. The
 * width is from the left board edge, as the distances in the table are, so it leaves out any part of
 * a curve that bulges past an edge.
 */
export function printedSize(board: BoardLayout): OverallSize {
  return {
    width: markedFrac32(profileEnd(board) - board.left.start[0]),
    depth: markedFrac32(board.depth + board.rise),
  };
}
