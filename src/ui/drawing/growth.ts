import type { ProfileElement } from "../../core/element";
import type { BoardLayout } from "../../core/geometry/board";
import { buildBoard } from "../../core/geometry/board";
import { bounds } from "../../core/geometry/primitives";
import type { RightSide } from "../../core/sides";
import type { Side } from "../../core/sides";
import { builtRight } from "../../core/sides";
import { SIXTEENTH } from "../../core/units";
import { elementSpans } from "./spans";
import type { Span } from "./spans";

function spanIn(board: BoardLayout, place: Side | "center", k: number): Span | undefined {
  if (place === "center") {
    const b = bounds(board.center);
    return { lo: b.minX, hi: b.maxX, mid: (b.minX + b.maxX) / 2, top: b.maxY, bottom: b.minY };
  }
  const profile = place === "left" ? board.left : board.right;
  return profile === undefined ? undefined : elementSpans(profile)[k];
}

function grown(
  left: ReadonlyArray<ProfileElement>,
  right: RightSide,
  place: Side | "center",
  k: number,
  patch: (e: ProfileElement) => ProfileElement,
): BoardLayout {
  const swap = (list: ReadonlyArray<ProfileElement>): ReadonlyArray<ProfileElement> =>
    list.map((e, i) => (i === k ? patch(e) : e));
  const grownLeft = place === "left" ? swap(left) : left;
  const r: RightSide =
    place === "right"
      ? { ...right, elements: swap(right.elements) }
      : place === "center"
        ? { ...right, center: patch(right.center) }
        : right;
  return buildBoard(grownLeft, builtRight(grownLeft, r), r.center);
}

/** Where an element sits on the drawing: its span, and the height of the face it hangs from. */
export interface DrawnAt {
  readonly span: Span;
  readonly endY: number;
}

interface ScreenBox {
  readonly y0: number;
  readonly y1: number;
}

function screenBox(span: Span, endY: number): ScreenBox {
  return { y0: endY - span.top, y1: endY - span.bottom };
}

/**
 * Whether the element at `k` on `place`, drawn `at` its span, grows downward on screen, its bottom
 * moving and its top held by the face or the elements above it, or upward, as a bead standing on
 * a two-sided board does. Found by growing its height a little and seeing which side of its box
 * moves further out. Every element grows to the right, held on the left by the board edge or the
 * elements beside it. Undefined when there is no such element.
 */
export function growsDown(
  left: ReadonlyArray<ProfileElement>,
  right: RightSide,
  place: Side | "center",
  k: number,
  at: DrawnAt,
): boolean | undefined {
  const board = grown(left, right, place, k, (e) => ({ ...e, h: e.h + SIXTEENTH }));
  const span = spanIn(board, place, k);
  if (span === undefined) return undefined;
  const from = screenBox(at.span, at.endY);
  const tall = screenBox(span, board.endY);
  return tall.y1 - from.y1 >= from.y0 - tall.y0;
}
