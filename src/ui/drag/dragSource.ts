import type { DragEvent } from "react";
import type { ElementType } from "../../core/elementType";
import type { CenterSource } from "../../core/sides";
import type { Side } from "../../core/sides";

/** What is being dragged with HTML drag and drop: a palette element or a card from one side. */
export type DragSource =
  | { readonly kind: "palette"; readonly elementType: ElementType }
  | { readonly kind: "sequence"; readonly side: Side; readonly index: number };

/** What a drag would put on the center line if dropped there. */
export function centerSource(d: DragSource): CenterSource {
  return d.kind === "palette"
    ? { kind: "new", type: d.elementType }
    : { kind: "side", side: d.side, index: d.index };
}

/** Whether a drag leaving an element has left it, rather than moved onto one of its children. */
export function leftElement(ev: DragEvent): boolean {
  return !(ev.relatedTarget instanceof Node && ev.currentTarget.contains(ev.relatedTarget));
}
