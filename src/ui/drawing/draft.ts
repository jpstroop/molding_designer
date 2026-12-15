import type { ElementType } from "../../core/elementType";
import type { CenterSource } from "../../core/sides";
import type { Side } from "../../core/sides";
import type { DesignerAction } from "../state/designer";

/** Where a dragged element would go if it were dropped now; drawn but not yet applied. */
export type Draft =
  | { readonly kind: "place"; readonly side: Side; readonly from: number; readonly slot: number }
  | {
      readonly kind: "insert";
      readonly side: Side;
      readonly elementType: ElementType;
      readonly slot: number;
    }
  | { readonly kind: "center"; readonly source: CenterSource; readonly width: number };

/** True when two drafts would drop the same element in the same place. */
export function sameDraft(a: Draft | undefined, b: Draft): boolean {
  if (a === undefined || a.kind !== b.kind) return false;
  if (a.kind === "center" || b.kind === "center") return JSON.stringify(a) === JSON.stringify(b);
  return a.side === b.side && a.slot === b.slot;
}

/** The action that applies a draft when the dragged element is let go or dropped. */
export function draftAction(draft: Draft): DesignerAction {
  switch (draft.kind) {
    case "place":
      return { type: "place", side: draft.side, from: draft.from, slot: draft.slot };
    case "insert":
      return {
        type: "insert",
        side: draft.side,
        elementType: draft.elementType,
        index: draft.slot,
      };
    case "center":
      return { type: "center", source: draft.source };
  }
}
