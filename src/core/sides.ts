import type { ProfileElement } from "./element";
import type { ProfileElementInput } from "./element";
import type { ElementPatch } from "./element";
import type { CenterType } from "./elementType";
import type { ElementType } from "./elementType";
import { isCenterType } from "./elementType";
import { createElement } from "./element";
import { patchElement } from "./element";
import { sameShape } from "./element";

/** Which side of the board an element is on: the left (the default) or the right. */
export type Side = "left" | "right";

/** Where an element sits: on one side, or on the center line between the two sides. */
export type Place = Side | "center";

/** A change to the center element: any field but the id, and only a type that can sit there. */
export type CenterPatch = Omit<ElementPatch, "type"> & { readonly type?: CenterType };

/** The center element's id, which no side's element has. */
export const CENTER_ID = 0;

/**
 * The right side of a two-sided profile: its own elements, or the left side's
 * mirror image, and the symmetric element on the center line between the two sides. An imported
 * side's elements are inputs, `E`, until they get ids.
 */
export interface RightSide<E extends ProfileElementInput = ProfileElement> {
  readonly elements: ReadonlyArray<E>;
  readonly mirror: boolean;
  readonly center: ProfileElement;
}

/** The center of a new two-sided profile: a fillet of no width, so the sides meet back to back. */
export const NO_CENTER: ProfileElement = createElement({ type: "fillet", w: 0 }, CENTER_ID);

/** A one-sided profile's right side: nothing there. */
export const ONE_SIDED: RightSide = { elements: [], mirror: false, center: NO_CENTER };

function symmetric(e: ProfileElement): ProfileElement {
  if (e.step === 0 && e.innerFillet && e.cite) return e;
  return { ...e, step: 0, innerFillet: true, cite: true };
}

/**
 * The center element after a change: a new type starts from that type's defaults, and the result
 * stays symmetric (no step, an astragal with both fillets).
 */
export function patchCenter(c: ProfileElement, patch: CenterPatch): ProfileElement {
  const type = patch.type ?? c.type;
  if (type !== c.type) return symmetric(createElement({ type }, CENTER_ID));
  const next = symmetric(patchElement(c, patch));
  return sameShape(next, c) ? c : next;
}

/** A center element of a type that can sit on the center line. */
export type CenterElement = ProfileElement & { readonly type: CenterType };

/**
 * True for a center element of a type that can sit on the center line, unless it is a fillet of no
 * width, which leaves the sides back to back.
 */
export function hasCenter(c: ProfileElement): c is CenterElement {
  return isCenterType(c.type) && (c.type !== "fillet" || c.w > 0);
}

/** True for a two-sided profile's right side: the left side's mirror image, or elements of its own. */
export function isTwoSided(right: RightSide): boolean {
  return right.mirror || right.elements.length > 0;
}

/** The right side's elements as built: the left side's when mirrored, undefined when one-sided. */
export function builtRight(
  left: ReadonlyArray<ProfileElement>,
  right: RightSide,
): ReadonlyArray<ProfileElement> | undefined {
  if (right.mirror) return left;
  return right.elements.length > 0 ? right.elements : undefined;
}

/**
 * How many sides a profile has: one, two with the right side the left's mirror
 * image, or two with the right side's own elements.
 */
export type SidesMode = "one" | "mirror" | "two";

/** The mode a right side is in. */
export function sidesMode(right: RightSide): SidesMode {
  if (right.mirror) return "mirror";
  return right.elements.length > 0 ? "two" : "one";
}

/** What a drop on the center line puts there: an element from one side, or a new one of a type. */
export type CenterSource =
  | { readonly kind: "side"; readonly side: Side; readonly index: number }
  | { readonly kind: "new"; readonly type: ElementType };

/** Both sides of a profile with its center element. */
export interface Sides {
  readonly left: ReadonlyArray<ProfileElement>;
  readonly right: RightSide;
}

function centered(e: ProfileElement): ProfileElement {
  return symmetric({ ...e, id: CENTER_ID, mod: e.type === "astragal" ? e.mod : undefined });
}

/**
 * The profile with an element moved or added onto the center line: it replaces the
 * center element, keeping its type and sizes, made symmetric, and leaves its side. A mirrored right
 * side follows the left. Undefined when it can't go there: a type that isn't symmetric, an element
 * that isn't on an editable side, or the only element on its side.
 */
export function toCenter(
  left: ReadonlyArray<ProfileElement>,
  right: RightSide,
  source: CenterSource,
): Sides | undefined {
  if (source.kind === "new") {
    if (!isCenterType(source.type)) return undefined;
    return {
      left,
      right: { ...right, center: centered(createElement({ type: source.type }, CENTER_ID)) },
    };
  }
  if (source.side === "right" && right.mirror) return undefined;
  const list = source.side === "left" ? left : right.elements;
  const e = list[source.index];
  if (e === undefined || list.length < 2 || !isCenterType(e.type)) return undefined;
  const rest = list.filter((_, k) => k !== source.index);
  const center = centered(e);
  return source.side === "left"
    ? { left: rest, right: { ...right, center } }
    : { left, right: { ...right, elements: rest, center } };
}
