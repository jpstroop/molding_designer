import { CONFIG } from "../../core/config";
import type { BoardLayout } from "../../core/geometry/board";
import type { Point } from "../../core/geometry/primitives";
import type { Primitive } from "../../core/geometry/primitives";
import { endPoint } from "../../core/geometry/primitives";
import { startPoint } from "../../core/geometry/primitives";

function cell(v: number): number {
  return Math.round(v / CONFIG.sameEnd);
}

function near(p: Point, q: Point): boolean {
  return Math.abs(q[0] - p[0]) < CONFIG.sameEnd && Math.abs(q[1] - p[1]) < CONFIG.sameEnd;
}

/**
 * Where each element on the board starts and ends, the sides' and the center element's, without
 * repeats: ends closer than {@link CONFIG.sameEnd} are one, the first found. The drawing marks
 * them so an element's extent is visible, for example an astragal's fillets as part of the
 * astragal.
 */
export function boardEnds(board: BoardLayout): ReadonlyArray<Point> {
  const runs: ReadonlyArray<ReadonlyArray<Primitive>> = [
    ...board.left.segments,
    ...(board.right?.segments ?? []),
    board.center,
  ];
  const kept = new Map<string, Point>();
  const add = (p: Point): void => {
    const i = cell(p[0]);
    const j = cell(p[1]);
    for (let di = -1; di <= 1; di++) {
      for (let dj = -1; dj <= 1; dj++) {
        const q = kept.get(`${i + di},${j + dj}`);
        if (q !== undefined && near(p, q)) return;
      }
    }
    kept.set(`${i},${j}`, p);
  };
  for (const run of runs) {
    const first = run[0];
    const last = run[run.length - 1];
    if (first === undefined || last === undefined) continue;
    add(startPoint(first));
    add(endPoint(last));
  }
  return [...kept.values()];
}
