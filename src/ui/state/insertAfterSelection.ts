import type { ElementType } from "../../core/elementType";
import type { DesignerAction } from "./designer";
import type { ProfileSides } from "./profileDescription";

/**
 * The action that adds a palette element just after the selected element, on its side: the right
 * side when it is selected there and has elements of its own, else the left. With nothing
 * selected on a side, the element goes at the left side's board edge.
 */
export function insertAfterSelection(
  { left, right }: ProfileSides,
  selected: number | undefined,
  elementType: ElementType,
): DesignerAction {
  const rightIndex = right.mirror ? -1 : right.elements.findIndex((e) => e.id === selected);
  if (rightIndex >= 0) {
    return { type: "insert", side: "right", elementType, index: rightIndex + 1 };
  }
  const index = left.findIndex((e) => e.id === selected);
  return { type: "insert", side: "left", elementType, index: index < 0 ? left.length : index + 1 };
}
