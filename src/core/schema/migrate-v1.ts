import type { ElementInput } from "../element";
import { THIRTY_SECOND } from "../units";

/** A version 1 quirk's own fields: `width` was the bottom width, uncapped. */
export interface V1Quirk {
  readonly depth: number | undefined;
  readonly width: number | undefined;
}

const V1_QUIRK_DEPTH = 0.125;

/**
 * Converts version 1 elements to version 2: each step moves from the
 * element's edge-side end to the inner end of the next element out, with its sign flipped; the
 * edge-most element's step is dropped; a quirk's width becomes its bottom width, capped at half
 * its depth. `quirks[k]` holds element k's version 1 quirk fields when it is a quirk.
 */
export function migrateV1(
  elements: ReadonlyArray<ElementInput>,
  quirks: ReadonlyArray<V1Quirk | undefined>,
): ReadonlyArray<ElementInput> {
  return elements.map((e, k): ElementInput => {
    const step = k === 0 ? 0 : -((elements[k - 1] as ElementInput).step ?? 0);
    const q = quirks[k];
    if (q === undefined) return { ...e, step };
    const h = q.depth ?? V1_QUIRK_DEPTH;
    return { ...e, step, h, w: Math.min(q.width ?? THIRTY_SECOND, h / 2) };
  });
}
