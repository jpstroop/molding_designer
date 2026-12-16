import type { ProfileElement } from "../../core/element";
import type { Side } from "../../core/sides";
import { CENTER_ID } from "../../core/sides";
import { isTwoSided } from "../../core/sides";
import type { ProfileSides } from "./profileDescription";

/** The selected element and where it sits: element `k` of a side, or the center element. */
export type SelectedElement =
  | {
      readonly kind: "side";
      readonly side: Side;
      readonly k: number;
      readonly e: ProfileElement;
    }
  | { readonly kind: "center"; readonly e: ProfileElement };

/**
 * The element of `profile` with the id `selected`: one of the left side's, one of a right side's
 * own, or a two-sided profile's center element. Undefined when nothing is selected or the id isn't
 * one of them, such as an element of a mirrored right side.
 */
export function selectedElement(
  { left, right }: ProfileSides,
  selected: number | undefined,
): SelectedElement | undefined {
  if (selected === undefined) return undefined;
  if (selected === CENTER_ID) {
    return isTwoSided(right) ? { kind: "center", e: right.center } : undefined;
  }
  const k = left.findIndex((e) => e.id === selected);
  const onLeft = left[k];
  if (onLeft !== undefined) return { kind: "side", side: "left", k, e: onLeft };
  const own = right.mirror ? [] : right.elements;
  const r = own.findIndex((e) => e.id === selected);
  const onRight = own[r];
  return onRight === undefined ? undefined : { kind: "side", side: "right", k: r, e: onRight };
}
