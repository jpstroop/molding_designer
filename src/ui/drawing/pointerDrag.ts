import type { ProfileElement } from "../../core/element";
import type { Place } from "../../core/sides";
import type { ProfileSides } from "../state/profileDescription";
import type { HandleHold } from "./Handles";
import type { DragStart } from "./resize";

/** Where a press on a handle started: the element it is on, the pointer, and its sizes then. */
export interface PointerPress {
  readonly side: Place;
  readonly k: number;
  readonly x0: number;
  readonly y0: number;
  readonly start: DragStart;
}

/** A press on one of the selected element's handles, and what it has taken hold of. */
export type PointerDrag = PointerPress & HandleHold;

/** A press at (`x0`, `y0`) on element `k` of `side`, `e`, starting from its sizes. */
export function pressOn(
  side: Place,
  k: number,
  e: ProfileElement,
  x0: number,
  y0: number,
): PointerPress {
  return { side, k, x0, y0, start: { w: e.w, h: e.h, step: e.step } };
}

/** The element a press holds in `profile`, or undefined when it has gone. */
export function heldElement(profile: ProfileSides, held: PointerPress): ProfileElement | undefined {
  const { left, right } = profile;
  return held.side === "center"
    ? right.center
    : (held.side === "left" ? left : right.elements)[held.k];
}
