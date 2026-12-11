import type { DragEvent } from "react";

/** Whether a drag leaving an element has left it, rather than moved onto one of its children. */
export function leftTarget(ev: DragEvent): boolean {
  return !(ev.relatedTarget instanceof Node && ev.currentTarget.contains(ev.relatedTarget));
}
