import type { BoardLayout } from "../../core/geometry/board";
import { boardOutline } from "../../core/geometry/board";
import type { Frame } from "../../core/geometry/svgPath";
import { lineTo } from "../../core/geometry/svgPath";
import { pathCommands } from "../../core/geometry/svgPath";
import { polylineData } from "../../core/geometry/svgPath";

/**
 * A board's outlines as SVG path data: the wood, the corner the cut removed, its edges, and a
 * one-sided board's face.
 */
export interface BoardPaths {
  readonly wood: string;
  readonly uncut: string;
  readonly edges: ReadonlyArray<string>;
  readonly face: string | undefined;
}

/**
 * The board's outlines with the wood down to `base`. A one-sided board's face runs on to
 * `faceEnd`; a two-sided board ends at its right edge. The uncut corner is the board edge carried
 * up to the face and the face carried back to the edge, across to the right edge of a two-sided
 * board.
 */
export function boardPaths(
  board: BoardLayout,
  f: Frame,
  base: number,
  faceEnd: number,
): BoardPaths {
  const { left, right } = board;
  const start = left.start;
  const end = right === undefined ? faceEnd : right.start[0];
  const edge = polylineData(f, [[start[0], base], start]);
  const wood = [
    edge,
    pathCommands(f, boardOutline(board) ?? left.path),
    ...(right === undefined ? [lineTo(f, [end, left.endY])] : []),
    lineTo(f, [end, base]),
    "Z",
  ].join(" ");
  const uncut = polylineData(f, [
    start,
    [start[0], board.endY],
    [right === undefined ? left.endX : end, board.endY],
    ...(right === undefined ? [] : [right.start]),
  ]);
  if (right !== undefined) {
    return {
      wood,
      uncut,
      edges: [edge, polylineData(f, [[end, base], right.start])],
      face: undefined,
    };
  }
  const face = polylineData(f, [
    [left.endX, left.endY],
    [end, left.endY],
  ]);
  return { wood, uncut, edges: [edge], face };
}
