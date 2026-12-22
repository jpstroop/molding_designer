import type { ProfileElement } from "./element";
import type { ElementPatch } from "./element";
import type { ElementType } from "./elementType";
import { createElement } from "./element";
import { patchElement } from "./element";
import { sameShape } from "./element";

/** A sequence after an edit, with the element that should be selected. */
export interface SequenceEdit {
  readonly elements: ReadonlyArray<ProfileElement>;
  readonly selected: number | undefined;
}

function clamp(i: number, n: number): number {
  return Math.max(0, Math.min(n, i));
}

/** An id no element in the given sequences uses. */
export function nextId(...sides: ReadonlyArray<ReadonlyArray<ProfileElement>>): number {
  let max = 0;
  for (const elements of sides) for (const e of elements) if (e.id > max) max = e.id;
  return max + 1;
}

/** Inserts a new element of `type` with default parameters at `index` (clamped), with `id`. */
export function insertElement(
  elements: ReadonlyArray<ProfileElement>,
  type: ElementType,
  index: number,
  id: number = nextId(elements),
): SequenceEdit {
  const e = createElement({ type }, id);
  const out = elements.slice();
  out.splice(clamp(index, elements.length), 0, e);
  return { elements: out, selected: e.id };
}

/**
 * Moves the element at `from` to the slot before the element now at `to` (`to` = length puts it
 * at the board edge). Out-of-range `from`, or a slot on either side of the element itself, leaves
 * the sequence unchanged and returns it as given.
 */
export function moveElement(
  elements: ReadonlyArray<ProfileElement>,
  from: number,
  to: number,
): ReadonlyArray<ProfileElement> {
  const e = elements[from];
  if (e === undefined) return elements;
  const slot = clamp(to, elements.length);
  if (slot === from || slot === from + 1) return elements;
  const out = elements.slice();
  out.splice(from, 1);
  out.splice(slot > from ? slot - 1 : slot, 0, e);
  return out;
}

/**
 * Removes the element at `from` and puts it at `slot`, counted among the remaining elements:
 * the placement used when dragging along the profile. Put back in its own place, the sequence is
 * returned as given.
 */
export function placeElement(
  elements: ReadonlyArray<ProfileElement>,
  from: number,
  slot: number,
): SequenceEdit {
  const e = elements[from];
  if (e === undefined) return { elements, selected: undefined };
  const at = clamp(slot, elements.length - 1);
  if (at === from) return { elements, selected: e.id };
  const out = elements.slice();
  out.splice(from, 1);
  out.splice(at, 0, e);
  return { elements: out, selected: e.id };
}

/** Puts a copy of the element at `index` right after it, on the board-edge side, with `id`. */
export function duplicateElement(
  elements: ReadonlyArray<ProfileElement>,
  index: number,
  id: number = nextId(elements),
): SequenceEdit {
  const e = elements[index];
  if (e === undefined) return { elements, selected: undefined };
  const copy = { ...e, id };
  const out = elements.slice();
  out.splice(index + 1, 0, copy);
  return { elements: out, selected: copy.id };
}

/** Removes the element with `id`. Nothing is selected afterward. */
export function removeElement(elements: ReadonlyArray<ProfileElement>, id: number): SequenceEdit {
  const out = elements.filter((e) => e.id !== id);
  return { elements: out.length === elements.length ? elements : out, selected: undefined };
}

/**
 * Applies a patch to the element with `id`; the same sequence back when there is none or the patch
 * changes nothing.
 */
export function updateElement(
  elements: ReadonlyArray<ProfileElement>,
  id: number,
  patch: ElementPatch,
): ReadonlyArray<ProfileElement> {
  const e = elements.find((x) => x.id === id);
  if (e === undefined) return elements;
  const next = patchElement(e, patch);
  return sameShape(e, next) ? elements : elements.map((x) => (x === e ? next : x));
}
