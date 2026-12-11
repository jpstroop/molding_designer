import type { ElementType } from "../../core/elementType";
import { insertElement } from "../../core/sequence";
import { nextId } from "../../core/sequence";
import { placeElement } from "../../core/sequence";
import type { CenterSource } from "../../core/sides";
import type { Side } from "../../core/sides";
import type { DesignerAction } from "../state/designer";
import type { ProfileSides } from "../state/profileDescription";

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

/** The profile as a draft would leave it, and the selection. */
export interface Preview {
  readonly profile: ProfileSides;
  readonly selected: number | undefined;
}

/**
 * The profile with a draft along a side applied, or undefined for none. A drop on the center line
 * isn't previewed: rebuilt, the side would narrow and the center line move under the pointer, so
 * the drawing only marks the target.
 */
export function preview(profile: ProfileSides, draft: Draft | undefined): Preview | undefined {
  if (draft === undefined || draft.kind === "center") return undefined;
  const { left, right } = profile;
  const list = draft.side === "left" ? left : right.elements;
  const e =
    draft.kind === "place"
      ? placeElement(list, draft.from, draft.slot)
      : insertElement(list, draft.elementType, draft.slot, nextId(left, right.elements));
  return {
    profile:
      draft.side === "left"
        ? { left: e.elements, right }
        : { left, right: { ...right, elements: e.elements } },
    selected: e.selected,
  };
}
