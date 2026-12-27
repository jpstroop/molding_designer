import { CONFIG } from "../../core/config";
import type { ElementPatch } from "../../core/element";
import { patchElement } from "../../core/element";
import type { ProfileElement } from "../../core/element";
import type { Adjustment } from "../../core/faceLimit";
import { shapeSpecs } from "./sliders";

function sizesInRange(e: ProfileElement, patch: ElementPatch): boolean {
  const next = patchElement(e, patch);
  return shapeSpecs(e).every(
    ({ key, min, max }) =>
      key === "sweep" ||
      (next[key] >= Math.min(min, e[key]) - CONFIG.eps &&
        next[key] <= Math.max(max, e[key]) + CONFIG.eps),
  );
}

/**
 * A slider's change to `e`, with one to its sweep stopped at the last value on the way that keeps
 * every size in the range of its slider, or no farther outside it than it is already. Any other
 * change is as given.
 */
export function withSizesInRange(e: ProfileElement, adjustment: Adjustment): Adjustment {
  const { patch, through } = adjustment;
  if (patch.sweep === undefined) return adjustment;
  const way = [...through, patch];
  const out = way.findIndex((p) => !sizesInRange(e, p));
  if (out < 0) return adjustment;
  return { patch: way[out - 1] ?? { sweep: e.sweep }, through: way.slice(0, Math.max(out - 1, 0)) };
}
