/** The modifiers that change an element's shape, in name order (Whelan p. 405). */
export const SHAPE_MODIFIERS = ["back", "lying", "soft"] as const;

/** A modifier that changes an element's shape. */
export type ShapeModifier = (typeof SHAPE_MODIFIERS)[number];

/**
 * The modifiers that appear in a name: the derived raised and dropped, then the shape modifiers.
 */
export const NAME_MODIFIERS = ["raised", "dropped", ...SHAPE_MODIFIERS] as const;

/** A modifier that appears in a name. */
export type NameModifier = (typeof NAME_MODIFIERS)[number];

/**
 * A modifier's code letter, its rank in the order modifier letters are written, and, for a shape
 * modifier, its label in the modifier select.
 */
export interface ModifierInfo {
  readonly code: string;
  readonly rank: number;
  readonly label?: string;
}

/**
 * Each modifier's letter and rank: lower-case letters precede the element letter in the order r or
 * d, b, l, s (Whelan p. 405).
 */
export const MODIFIER_INFO = {
  raised: { code: "r", rank: 0 },
  dropped: { code: "d", rank: 0 },
  back: { code: "b", rank: 1, label: "back (b): faces the other way" },
  lying: { code: "l", rank: 2, label: "lying (l): bead + flute" },
  soft: { code: "s", rank: 3, label: "soft (s): rounded into its fillets" },
} as const satisfies Readonly<Record<NameModifier, ModifierInfo>>;

/** The shape modifier with this name, or undefined for anything else. */
export function shapeModifier(value: string): ShapeModifier | undefined {
  return SHAPE_MODIFIERS.find((m) => m === value);
}
