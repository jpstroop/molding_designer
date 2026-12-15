import type { ProfileElement } from "../../core/element";
import type { Place } from "../../core/sides";
import type { ProfileSides } from "../state/profileDescription";
import type { ElementGesture } from "./gesture";
import type { HandleGrip } from "./Handles";
import type { DragStart } from "./resize";

/** Where a press on the drawing started: the element pressed, the pointer, and its sizes then. */
export interface PointerPress {
  readonly side: Place;
  readonly k: number;
  readonly x0: number;
  readonly y0: number;
  readonly start: DragStart;
}

/**
 * A press on the drawing: on an element, with how far it moves before it is a drag and the gesture
 * its drag has become once it has, or on one of the selected element's handles.
 */
export type PointerDrag =
  | (PointerPress & {
      readonly kind: "element";
      readonly threshold: number;
      readonly gesture: ElementGesture | undefined;
    })
  | (PointerPress & { readonly kind: "handle"; readonly handle: HandleGrip });

/** What happens to a press: it starts, its drag becomes a gesture, or it is let go. */
export type PointerAction =
  | { readonly type: "press"; readonly drag: PointerDrag }
  | { readonly type: "gesture"; readonly gesture: ElementGesture }
  | { readonly type: "release" };

/**
 * The press after `action`: a new press replaces any other; an element's drag keeps the first
 * gesture it becomes; letting go ends it.
 */
export function pointerDrag(
  state: PointerDrag | undefined,
  action: PointerAction,
): PointerDrag | undefined {
  switch (action.type) {
    case "press":
      return action.drag;
    case "gesture":
      return state?.kind === "element" && state.gesture === undefined
        ? { ...state, gesture: action.gesture }
        : state;
    case "release":
      return undefined;
  }
}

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
export function heldElement(profile: ProfileSides, held: PointerDrag): ProfileElement | undefined {
  const { left, right } = profile;
  return held.side === "center"
    ? right.center
    : (held.side === "left" ? left : right.elements)[held.k];
}
