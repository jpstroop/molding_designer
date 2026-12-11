import type { ProfileElement } from "../../core/element";
import type { BoardLayout } from "../../core/geometry/board";
import { buildBoard } from "../../core/geometry/board";
import type { RightSide } from "../../core/sides";
import type { Side } from "../../core/sides";
import { builtRight } from "../../core/sides";
import { SIXTEENTH } from "../../core/units";
import { elementSpans } from "./spans";
import type { PixelBox } from "./spans";
import { screenBox } from "./spans";
import { spanOf } from "./spans";

function spanBox(board: BoardLayout, place: Side | "center", k: number): PixelBox | undefined {
  const frame = { scale: 1, ox: 0, oy: board.endY };
  if (place === "center") return screenBox(frame, spanOf(board.center), 0);
  const profile = place === "left" ? board.left : board.right;
  const span = profile === undefined ? undefined : elementSpans(profile)[k];
  return span === undefined ? undefined : screenBox(frame, span, 0);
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

/**
 * Whether the element at `k` on `place` of the profile laid out as `board` grows downward on
 * screen, its bottom moving and its top held by the face or the elements above it, or upward, as
 * a bead standing on a two-sided board does. Found by growing its height a little and seeing which
 * side of its box moves further out. Every element grows to the right, held on the left by the
 * board edge or the elements beside it. Undefined when there is no such element.
 */
export function growsDown(
  left: ReadonlyArray<ProfileElement>,
  right: RightSide,
  place: Side | "center",
  k: number,
  board: BoardLayout,
): boolean | undefined {
  const from = spanBox(board, place, k);
  const tall = spanBox(
    grown(left, right, place, k, (e) => ({ ...e, h: e.h + SIXTEENTH })),
    place,
    k,
  );
  if (from === undefined || tall === undefined) return undefined;
  return tall.y1 - from.y1 >= from.y0 - tall.y0;
}
