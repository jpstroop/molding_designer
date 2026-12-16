import type { ElementType } from "../../core/elementType";
import type { DesignerAction } from "./designer";
import type { ProfileSides } from "./profileDescription";
import { selectedElement } from "./selectedElement";

/**
 * The action that adds a palette element just after the selected element, on its side: the right
 * side when it is selected there and has elements of its own, else the left. With nothing
 * selected on a side, the element goes at the left side's board edge.
 */
export function insertAfterSelection(
  profile: ProfileSides,
  selected: number | undefined,
  elementType: ElementType,
): DesignerAction {
  const at = selectedElement(profile, selected);
  if (at?.kind === "side") {
    return { type: "insert", side: at.side, elementType, index: at.k + 1 };
  }
  return { type: "insert", side: "left", elementType, index: profile.left.length };
}
