import type { Element } from "../element";
import type { ElementPatch } from "../element";
import { isLyingOgee } from "../element";

/**
 * Reshapes an element so its curve is a true circle of radius r, or
 * returns undefined when the element can't be snapped.
 */
export function snapPatch(e: Element, r: number): ElementPatch | undefined {
  if (isLyingOgee(e)) {
    const c = e.w / 2;
    if (c > 2 * r) return { w: 4 * r, h: 2 * r };
    return { h: 2 * (r - Math.sqrt(r * r - (c * c) / 4)) };
  }
  switch (e.type) {
    case "ovolo":
    case "cove":
      return { w: r, h: r };
    case "ogee":
    case "reverseOgee":
      return { w: 2 * r, h: 2 * r };
    case "astragal":
      return { w: 2 * r };
    case "bead":
    case "flute":
      if (e.w > 2 * r) return { w: 2 * r, h: r };
      return { h: r - Math.sqrt(r * r - (e.w * e.w) / 4) };
    case "fillet":
    case "bevel":
    case "quirk":
    case "scotia":
    case "beak":
    case "gothicBead":
      return undefined;
  }
}
