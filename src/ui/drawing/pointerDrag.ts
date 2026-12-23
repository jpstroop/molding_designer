import type { ProfileElement } from "../../core/element";
import type { Place } from "../../core/sides";
import { SIXTEENTH } from "../../core/units";
import type { ProfileSides } from "../state/profileDescription";
import type { HandleHold } from "./Handles";
import type { DragStart } from "./resize";
import { SCREEN_LAYOUT } from "./screenLayout";

/**
 * Where a press on a handle started: the element it is on, the pointer, whether it is a finger,
 * and the element's sizes then.
 */
export interface PointerPress {
  readonly side: Place;
  readonly k: number;
  readonly x0: number;
  readonly y0: number;
  readonly touch: boolean;
  readonly start: DragStart;
}

/** A press on one of the selected element's handles, and what it has taken hold of. */
export type PointerDrag = PointerPress & HandleHold;

/**
 * A press at (`x0`, `y0`) on element `k` of `side`, `e`, by a finger when `touch`, starting from
 * its sizes.
 */
export function pressOn(
  side: Place,
  k: number,
  e: ProfileElement,
  x0: number,
  y0: number,
  touch: boolean,
): PointerPress {
  return { side, k, x0, y0, touch, start: { w: e.w, h: e.h, step: e.step } };
}

const TOUCH_RESIZE_PPI = SCREEN_LAYOUT.touchResizeStepPx / SIXTEENTH;

/**
 * The pixels of travel per inch of a resize by `press` on a drawing at `ppi`: a mouse or pen
 * follows the drawing's scale exactly, and a finger takes at least
 * {@link SCREEN_LAYOUT.touchResizeStepPx} pixels for each sixteenth, however small the drawing.
 */
export function dragScale(press: Pick<PointerPress, "touch">, ppi: number): number {
  return press.touch ? Math.max(ppi, TOUCH_RESIZE_PPI) : ppi;
}

/** The element a press holds in `profile`, or undefined when it has gone. */
export function heldElement(profile: ProfileSides, held: PointerPress): ProfileElement | undefined {
  const { left, right } = profile;
  return held.side === "center"
    ? right.center
    : (held.side === "left" ? left : right.elements)[held.k];
}
