import type { ElementType } from "../core/element";

/** What is being dragged with HTML drag and drop: a palette element or a sequence card. */
export type DragSource =
  | { readonly kind: "palette"; readonly elementType: ElementType }
  | { readonly kind: "sequence"; readonly index: number };
