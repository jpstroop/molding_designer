import type { ElementType } from "../core/element";
import type { Side } from "../core/sides";

/** What is being dragged with HTML drag and drop: a palette element or a card from one side. */
export type DragSource =
  | { readonly kind: "palette"; readonly elementType: ElementType }
  | { readonly kind: "sequence"; readonly side: Side; readonly index: number };
