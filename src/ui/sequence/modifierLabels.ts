import type { ShapeModifier } from "../../core/element";

/** The modifier select's option labels. */
export const MODIFIER_LABELS: Readonly<Record<Exclude<ShapeModifier, "">, string>> = {
  back: "back (b): faces the other way",
  lying: "lying (l): bead + flute",
  soft: "soft (s): rounded into its fillets",
};
