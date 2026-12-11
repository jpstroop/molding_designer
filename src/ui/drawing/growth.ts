import type { Element } from "../../core/element";
import type { Board } from "../../core/geometry/board";
import { buildBoard } from "../../core/geometry/board";
import { bounds } from "../../core/geometry/primitives";
import type { RightSide } from "../../core/sides";
import type { Side } from "../../core/sides";
import { builtRight } from "../../core/sides";
import { SIXTEENTH } from "../../core/units";
import { elementSpans } from "./insertion";

interface ScreenBox {
  readonly y0: number;
  readonly y1: number;
}

function boxOf(board: Board, place: Side | "center", k: number): ScreenBox {
  if (place === "center") {
    const b = bounds(board.center);
    return { y0: board.endY - b.maxY, y1: board.endY - b.minY };
  }
  const profile = place === "left" ? board.left : board.right;
  const s = profile === undefined ? undefined : elementSpans(profile)[k];
  if (s === undefined) throw new Error(`No element ${k + 1} on the ${place} side.`);
  return { y0: board.endY - s.top, y1: board.endY - s.bottom };
}

function grown(
  els: ReadonlyArray<Element>,
  right: RightSide,
  place: Side | "center",
  k: number,
  patch: (e: Element) => Element,
): Board {
  const swap = (list: ReadonlyArray<Element>): ReadonlyArray<Element> =>
    list.map((e, i) => (i === k ? patch(e) : e));
  const left = place === "left" ? swap(els) : els;
  const r: RightSide =
    place === "right"
      ? { ...right, elements: swap(right.elements) }
      : place === "center"
        ? { ...right, center: patch(right.center) }
        : right;
  return buildBoard(left, builtRight(left, r), r.center);
}

/**
 * Whether the element at `k` on `place` grows downward on screen, its bottom moving and its top
 * held by the face or the elements above it, or upward, as a bead standing on a two-sided board
 * does. Found by growing its height a little and seeing which side of its box moves further out.
 * Every element grows to the right, held on the left by the board edge or the elements beside it.
 */
export function growsDown(
  els: ReadonlyArray<Element>,
  right: RightSide,
  place: Side | "center",
  k: number,
): boolean {
  const at = boxOf(
    grown(els, right, place, k, (e) => e),
    place,
    k,
  );
  const tall = boxOf(
    grown(els, right, place, k, (e) => ({ ...e, h: e.h + SIXTEENTH })),
    place,
    k,
  );
  return tall.y1 - at.y1 >= at.y0 - tall.y0;
}
