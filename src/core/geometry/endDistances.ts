import type { BoardLayout } from "./board";
import type { Point } from "./primitives";
import type { Primitive } from "./primitives";
import { endPoint } from "./primitives";
import { startPoint } from "./primitives";

/** How far one end of an element is from 0,0, where the left board edge meets the face. */
export interface EndDistance {
  /** In from the left board edge. */
  readonly across: number;
  /** Below the board face; negative above it. */
  readonly down: number;
}

/**
 * How far each end of an element drawn on `board` as `outline` is from 0,0, in the order it is
 * drawn: a side's element from its end nearer that side's board edge, the center one from its left
 * end. Empty for an element that isn't drawn, as a center of no width isn't.
 */
export function endDistances(
  board: BoardLayout,
  outline: ReadonlyArray<Primitive>,
): ReadonlyArray<EndDistance> {
  const [edgeX] = board.left.start;
  const ends: ReadonlyArray<Point> = [
    ...outline.slice(0, 1).map(startPoint),
    ...outline.slice(-1).map(endPoint),
  ];
  return ends.map(([x, y]) => ({ across: x - edgeX, down: board.endY - y }));
}
