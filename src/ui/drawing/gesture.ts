/** What dragging an element on the drawing does: move it along the profile, or set its step. */
export type ElementGesture = "reorder" | "step";

/** How far the pointer moves before a press becomes a drag, in pixels. */
export const DRAG_THRESHOLD_PX = 4;

/**
 * The gesture a drag has become once the pointer has moved (dx, dy) pixels: mostly sideways
 * reorders, mostly up or down sets the step. Undefined until it passes the threshold.
 */
export function gestureFor(dx: number, dy: number): ElementGesture | undefined {
  if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return undefined;
  return Math.abs(dy) > Math.abs(dx) ? "step" : "reorder";
}
