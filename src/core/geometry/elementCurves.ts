import { CONFIG } from "../config";
import type { ProfileElement } from "../element";
import { elementShape } from "./elements";
import type { Arc } from "./primitives";

/** One of an element's curves, as drawn. */
export interface ElementCurve {
  /** Bulging out of the wood, rather than hollowed into it. */
  readonly convex: boolean;
  /** Its radius when it is part of a circle; undefined when it is elliptical. */
  readonly radius: number | undefined;
}

function curve({ rx, ry, t0, t1 }: Arc): ElementCurve {
  const circular = Math.abs(rx - ry) <= CONFIG.circularRatio * Math.max(rx, ry);
  return { convex: t1 < t0, radius: circular ? rx : undefined };
}

/**
 * The curves that give an element its shape, each listed once: one for a shape whose two curves
 * are alike, a scotia's two from its inner end, and a beak's convex curve before its concave one.
 * A soft astragal's blends into its fillets are left out. Empty for an element with no curve of
 * its own, as a quirk is, since it carries on its neighbor's.
 */
export function elementCurves(e: ProfileElement): ReadonlyArray<ElementCurve> {
  const curves = elementShape(e, undefined).flatMap((p) => (p.kind === "arc" ? [curve(p)] : []));
  switch (e.type) {
    case "fillet":
    case "bevel":
    case "quirk":
    case "ovolo":
    case "cove":
    case "bead":
    case "flute":
    case "gothicBead":
    case "ogee":
    case "reverseOgee":
      return curves.slice(0, 1);
    case "astragal":
      return curves.filter((c) => c.convex);
    case "scotia":
      return curves.reverse();
    case "beak":
      return [...curves.filter((c) => c.convex), ...curves.filter((c) => !c.convex)];
  }
}
