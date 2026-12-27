import { CONFIG } from "./config";
import type { ShapeModifier } from "./modifier";
import { SIXTEENTH } from "./units";
import { THIRTY_SECOND } from "./units";

/** The thirteen profile elements in palette order (Whelan p. 405). */
export const ELEMENT_TYPES = [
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
] as const;

/** One of the thirteen profile elements. */
export type ElementType = (typeof ELEMENT_TYPES)[number];

/** Everything about an element type that doesn't depend on a particular element's settings. */
export interface ElementTypeInfo {
  readonly name: string;
  readonly label: string;
  /** The type's capital letter in a code (Whelan p. 405). */
  readonly code: string;
  readonly defaults: { readonly w: number; readonly h?: number; readonly r?: number };
  /**
   * The shape modifiers valid for the type: back (Whelan p. 403), lying for ogees (p. 398) and soft
   * for an astragal (p. 397).
   */
  readonly modifiers: ReadonlyArray<ShapeModifier>;
  /** Fillets and bevels, the only elements that may be left out of the name by choice. */
  readonly citable: boolean;
  /** Whether it can sit on the center line: symmetric, with both ends level. */
  readonly center: boolean;
  /**
   * Whether `h` is a height on the drawing (a fillet has none; an astragal's `h` is its fillet
   * width). With the board face fixed, a larger `h` always moves the element's lower edge down,
   * whatever the modifier.
   */
  readonly hasHeight: boolean;
  /** Whether a quirk inward of it pairs with it as one item, as in QUIRK OVOLO (Whelan p. 397). */
  readonly quirkPartner: boolean;
  /**
   * Whether it is drawn with quarter arcs that can stop short of the vertical. A lying reverse ogee
   * has none, though the type does.
   */
  readonly swept: boolean;
  /** The tallest it can be at width w. */
  readonly maxHeight?: (w: number) => number;
  /** The lowest it can be at width w. */
  readonly minHeight?: (w: number) => number;
}

/**
 * The lowest height, in sixteenths, at which a gothic bead of width w comes to a point: its two
 * arcs meet in a point only when it is taller than half its width.
 */
export function gothicMinHeight(w: number): number {
  return Math.ceil((w / 2 + CONFIG.tol) / SIXTEENTH) * SIXTEENTH;
}

const halfCircle = (w: number): number => w / 2;

const INFO = {
  bevel: {
    name: "BEVEL",
    label: "Bevel",
    code: "L",
    defaults: { w: 0.25, h: 0.25 },
    modifiers: [],
    citable: true,
    center: false,
    hasHeight: true,
    quirkPartner: false,
    swept: false,
  },
  fillet: {
    name: "FILLET",
    label: "Fillet",
    code: "F",
    defaults: { w: 0.125 },
    modifiers: [],
    citable: true,
    center: true,
    hasHeight: false,
    quirkPartner: false,
    swept: false,
  },
  quirk: {
    name: "QUIRK",
    label: "Quirk",
    code: "Q",
    defaults: { h: 0.125, w: THIRTY_SECOND },
    modifiers: [],
    citable: false,
    center: false,
    hasHeight: true,
    quirkPartner: false,
    swept: false,
  },
  ovolo: {
    name: "OVOLO",
    label: "Ovolo",
    code: "V",
    defaults: { w: 0.375, h: 0.375 },
    modifiers: ["back"],
    citable: false,
    center: false,
    hasHeight: true,
    quirkPartner: true,
    swept: true,
  },
  bead: {
    name: "BEAD",
    label: "Bead",
    code: "B",
    defaults: { w: 0.25, h: 0.125 },
    modifiers: [],
    citable: false,
    center: true,
    hasHeight: true,
    quirkPartner: true,
    swept: false,
    // Whelan p. 403: a bead taller than a half circle isn't a bead.
    maxHeight: halfCircle,
  },
  astragal: {
    name: "ASTRAGAL",
    label: "Astragal",
    code: "A",
    defaults: { w: 0.25, h: SIXTEENTH },
    modifiers: ["soft"],
    citable: false,
    center: true,
    hasHeight: false,
    quirkPartner: false,
    swept: false,
  },
  cove: {
    name: "COVE",
    label: "Cove",
    code: "C",
    defaults: { w: 0.375, h: 0.375 },
    modifiers: ["back"],
    citable: false,
    center: false,
    hasHeight: true,
    quirkPartner: false,
    swept: true,
  },
  flute: {
    name: "FLUTE",
    label: "Flute",
    code: "H",
    defaults: { w: 0.375, h: 0.1875 },
    modifiers: [],
    citable: false,
    center: true,
    hasHeight: true,
    quirkPartner: false,
    swept: false,
    // INTERPRETATION: a flute is a bead's arc mirrored, and past a half circle either one curls
    // back under itself, which no plane can cut, so both stop there.
    maxHeight: halfCircle,
  },
  scotia: {
    name: "SCOTIA",
    label: "Scotia",
    code: "S",
    defaults: { w: 0.5, h: 0.1875, r: 0.25 },
    modifiers: ["back"],
    citable: false,
    center: false,
    hasHeight: true,
    quirkPartner: false,
    swept: true,
  },
  ogee: {
    name: "OGEE",
    label: "Ogee",
    code: "O",
    defaults: { w: 0.5, h: 0.5 },
    modifiers: ["back", "lying"],
    citable: false,
    center: false,
    hasHeight: true,
    quirkPartner: true,
    swept: false,
  },
  reverseOgee: {
    name: "REVERSE OGEE",
    label: "Rev. ogee",
    code: "R",
    defaults: { w: 0.5, h: 0.5 },
    modifiers: ["back", "lying"],
    citable: false,
    center: false,
    hasHeight: true,
    quirkPartner: false,
    swept: true,
  },
  beak: {
    name: "BEAK",
    label: "Beak",
    code: "K",
    defaults: { w: 0.5, h: 0.375 },
    modifiers: ["back"],
    citable: false,
    center: false,
    hasHeight: true,
    quirkPartner: false,
    swept: false,
  },
  gothicBead: {
    name: "GOTHIC BEAD",
    label: "Gothic bead",
    code: "G",
    defaults: { w: 0.375, h: 0.375 },
    modifiers: [],
    citable: false,
    center: true,
    hasHeight: true,
    quirkPartner: false,
    swept: false,
    minHeight: gothicMinHeight,
  },
} as const satisfies Readonly<Record<ElementType, ElementTypeInfo>>;

/** Each element type's facts, by type. */
export const TYPE_INFO: Readonly<Record<ElementType, ElementTypeInfo>> = INFO;

/** An element type that can sit on the center line. */
export type CenterType = {
  [T in ElementType]: (typeof INFO)[T]["center"] extends true ? T : never;
}[ElementType];

/** True when a value is the name of an element type. */
export function isElementType(value: unknown): value is ElementType {
  return typeof value === "string" && ELEMENT_TYPES.some((t) => t === value);
}

/** True when a value is the name of an element type that can sit on the center line. */
export function isCenterType(value: unknown): value is CenterType {
  return isElementType(value) && TYPE_INFO[value].center;
}

/** The element types that can sit on the center line, in palette order. */
export const CENTER_TYPES: ReadonlyArray<CenterType> = ELEMENT_TYPES.filter(isCenterType);
