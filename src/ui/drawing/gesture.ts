import { SCREEN_LAYOUT } from "./viewport";

/** What dragging an element on the drawing does: move it along the profile, or set its step. */
export type ElementGesture = "reorder" | "step";

/**
 * How far a pointer of `pointerType` moves, in pixels, before a press becomes a drag: farther for
 * a finger, which wavers as it presses.
 */
export function dragThreshold(pointerType: string): number {
  return pointerType === "touch" ? SCREEN_LAYOUT.touchDragThreshold : SCREEN_LAYOUT.dragThreshold;
}

/**
 * The gesture a drag has become once the pointer has moved (dx, dy) pixels: mostly sideways
 * reorders, mostly up or down sets the step. Undefined until it moves `threshold` pixels.
 */
export function gestureFor(dx: number, dy: number, threshold: number): ElementGesture | undefined {
  if (Math.hypot(dx, dy) < threshold) return undefined;
  return Math.abs(dy) > Math.abs(dx) ? "step" : "reorder";
}
