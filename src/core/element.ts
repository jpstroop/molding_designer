import { CONFIG } from "./config";
import { SIXTEENTH } from "./units";
import { THIRTY_SECOND } from "./units";

/** The thirteen profile elements (Whelan p. 405). */
export type ElementType =
  | "bevel"
  | "fillet"
  | "quirk"
  | "ovolo"
  | "bead"
  | "astragal"
  | "cove"
  | "flute"
  | "scotia"
  | "ogee"
  | "reverseOgee"
  | "beak"
  | "gothicBead";

/** A modifier that changes an element's shape; `""` is none. */
export type ShapeModifier = "" | "back" | "lying" | "soft";

/** A modifier that appears in a name: the shape modifiers plus the derived raised and dropped. */
export type NameModifier = "raised" | "dropped" | "back" | "lying" | "soft";

/** A shape parameter of an element. */
export type ShapeKey = "w" | "h" | "r";

/** Display name, palette label, code letter and default parameters of an element type. */
export interface ElementTypeInfo {
  readonly name: string;
  readonly label: string;
  readonly code: string;
  readonly defaults: { readonly w: number; readonly h?: number; readonly r?: number };
}

/** The element types in palette order. */
export const ELEMENT_TYPES: ReadonlyArray<ElementType> = [
  "bevel",
  "fillet",
  "quirk",
  "ovolo",
  "bead",
  "astragal",
  "cove",
  "flute",
  "scotia",
  "ogee",
  "reverseOgee",
  "beak",
  "gothicBead",
];

/** True when a value is the name of an element type. */
export function isElementType(value: unknown): value is ElementType {
  return typeof value === "string" && ELEMENT_TYPES.some((t) => t === value);
}

/** Each element type's name, label, code letter (Whelan p. 405) and default parameters. */
export const TYPE_INFO: Readonly<Record<ElementType, ElementTypeInfo>> = {
  bevel: { name: "BEVEL", label: "Bevel", code: "L", defaults: { w: 0.25, h: 0.25 } },
  fillet: { name: "FILLET", label: "Fillet", code: "F", defaults: { w: 0.125 } },
  quirk: { name: "QUIRK", label: "Quirk", code: "Q", defaults: { h: 0.125, w: THIRTY_SECOND } },
  ovolo: { name: "OVOLO", label: "Ovolo", code: "V", defaults: { w: 0.375, h: 0.375 } },
  bead: { name: "BEAD", label: "Bead", code: "B", defaults: { w: 0.25, h: 0.125 } },
  astragal: { name: "ASTRAGAL", label: "Astragal", code: "A", defaults: { w: 0.25, h: SIXTEENTH } },
  cove: { name: "COVE", label: "Cove", code: "C", defaults: { w: 0.375, h: 0.375 } },
  flute: { name: "FLUTE", label: "Flute", code: "H", defaults: { w: 0.375, h: 0.1875 } },
  scotia: { name: "SCOTIA", label: "Scotia", code: "S", defaults: { w: 0.5, h: 0.1875, r: 0.25 } },
  ogee: { name: "OGEE", label: "Ogee", code: "O", defaults: { w: 0.5, h: 0.5 } },
  reverseOgee: {
    name: "REVERSE OGEE",
    label: "Rev. ogee",
    code: "R",
    defaults: { w: 0.5, h: 0.5 },
  },
  beak: { name: "BEAK", label: "Beak", code: "K", defaults: { w: 0.5, h: 0.375 } },
  gothicBead: {
    name: "GOTHIC BEAD",
    label: "Gothic bead",
    code: "G",
    defaults: { w: 0.375, h: 0.375 },
  },
};

/** The modifier letters, which precede the element letter in this order (Whelan p. 405). */
export const MODIFIER_CODE: Readonly<Record<NameModifier, string>> = {
  raised: "r",
  dropped: "d",
  back: "b",
  lying: "l",
  soft: "s",
};

/** The shape modifiers in name order. */
export const SHAPE_MODIFIERS: ReadonlyArray<Exclude<ShapeModifier, "">> = ["back", "lying", "soft"];

const BACK_TYPES: ReadonlySet<ElementType> = new Set<ElementType>([
  "ovolo",
  "cove",
  "scotia",
  "ogee",
  "reverseOgee",
  "beak",
]);

/** The shape modifiers valid for a type. */
export function allowedModifiers(type: ElementType): ReadonlyArray<Exclude<ShapeModifier, "">> {
  const list: Array<Exclude<ShapeModifier, "">> = [];
  // Whelan p. 403: back.
  if (BACK_TYPES.has(type)) list.push("back");
  // Whelan p. 398: lying ogees.
  if (type === "ogee" || type === "reverseOgee") list.push("lying");
  // Whelan p. 397: soft astragal.
  if (type === "astragal") list.push("soft");
  return list;
}

/** One element of a profile, with every parameter filled in. */
export interface ProfileElement {
  readonly id: number;
  readonly type: ElementType;
  readonly mod: ShapeModifier;
  /** Step at the inner end, relative to the next element inward: + raised, − dropped. */
  readonly step: number;
  /** Fillets and bevels only: false leaves the element out of the name. */
  readonly cite: boolean;
  readonly w: number;
  readonly h: number;
  readonly r: number;
  /** Astragal only: whether it has an inner fillet. */
  readonly innerFillet: boolean;
}

/** An element as written in fixtures and imports: omitted fields take the type's defaults. */
export interface ProfileElementInput {
  readonly type: ElementType;
  readonly mod?: ShapeModifier;
  readonly step?: number;
  readonly cite?: boolean;
  readonly w?: number;
  readonly h?: number;
  readonly r?: number;
  readonly innerFillet?: boolean;
}

/** A change to an element, as applied by an edit or a naming note's fix. */
export type ElementPatch = Partial<Omit<ProfileElement, "id">>;

/** True when the element has modifier `m` and the modifier is valid for its type. */
export function hasModifier(e: ProfileElement, m: Exclude<ShapeModifier, "">): boolean {
  return e.mod === m && allowedModifiers(e.type).includes(m);
}

/** True for an ogee or reverse ogee with the lying modifier (Whelan p. 398). */
export function isLyingOgee(e: ProfileElement): boolean {
  return (e.type === "ogee" || e.type === "reverseOgee") && hasModifier(e, "lying");
}

/** Builds an element from its input, filling omitted parameters from the type defaults. */
export function createElement(input: ProfileElementInput, id: number): ProfileElement {
  const defaults = TYPE_INFO[input.type].defaults;
  const mod = input.mod ?? "";
  return {
    id,
    type: input.type,
    mod: mod !== "" && allowedModifiers(input.type).includes(mod) ? mod : "",
    step: input.step ?? 0,
    cite: input.cite ?? true,
    w: input.w ?? defaults.w,
    h: input.h ?? defaults.h ?? 0,
    r: input.r ?? defaults.r ?? 0,
    innerFillet: input.innerFillet ?? true,
  };
}

/** Builds a profile's elements from inputs, numbering their ids from `firstId`. */
export function createElements(
  inputs: ReadonlyArray<ProfileElementInput>,
  firstId = 1,
): ReadonlyArray<ProfileElement> {
  return inputs.map((input, i) => createElement(input, firstId + i));
}

/**
 * The lowest height, in sixteenths, at which a gothic bead of width w comes to a point: its two
 * arcs meet in a point only when it is taller than half its width.
 */
export function gothicMinHeight(w: number): number {
  return Math.ceil((w / 2 + CONFIG.tol) / SIXTEENTH) * SIXTEENTH;
}

function limitedHeight(type: ElementType, w: number, h: number): number {
  // Whelan p. 403: a bead taller than a half circle isn't a bead.
  // INTERPRETATION: a flute is the same arc mirrored, and past a half circle either one curls back
  // under itself, which no plane can cut, so both stop there.
  if ((type === "bead" || type === "flute") && h > w / 2) return w / 2;
  if (type === "gothicBead") return Math.max(h, gothicMinHeight(w));
  return h;
}

/**
 * Applies a patch, keeping the modifier valid for the (possibly new) type, a bead or flute no
 * deeper than a half circle, and a gothic bead tall enough to come to a point.
 */
export function patchElement(e: ProfileElement, patch: ElementPatch): ProfileElement {
  const next = { ...e, ...patch };
  const mod = next.mod !== "" && !allowedModifiers(next.type).includes(next.mod) ? "" : next.mod;
  const h = limitedHeight(next.type, next.w, next.h);
  return mod === next.mod && h === next.h ? next : { ...next, mod, h };
}

/** True for fillets and bevels, the only elements that may be left out of the name by choice. */
export function isCitable(type: ElementType): boolean {
  return type === "fillet" || type === "bevel";
}
