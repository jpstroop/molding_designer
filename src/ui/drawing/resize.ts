import type { ElementPatch } from "../../core/element";
import type { ParamSpec } from "../../core/params";
import type { SizeSliders } from "../../core/params";
import { sliderValue } from "../sequence/sliderValue";
import { storedValue } from "../sequence/sliderValue";

/** The values a drag on the drawing starts from. */
export interface DragStart {
  readonly w: number;
  readonly h: number;
  readonly step: number;
}

function fit(spec: ParamSpec, slider: number): number {
  return storedValue(spec, Math.min(spec.max, Math.max(spec.min, slider)));
}

/**
 * The step after dragging an element up by `up` inches (negative for down), snapped and kept in
 * the range of its step slider `spec`. Up raises it; on the innermost element up brings it nearer
 * the board face.
 */
export function stepPatch(
  spec: ParamSpec,
  start: DragStart,
  up: number,
): Pick<ElementPatch, "step"> {
  const from = sliderValue(spec, start.step);
  return { step: fit(spec, spec.invert ? from - up : from + up) };
}

/**
 * The width after dragging the width handle right by `dx` inches, or the height after dragging
 * the height handle down by `dy` inches, kept in the range of its `sliders`. With `keepRatio`, the
 * other dimension scales by the same factor, when the element has both and neither starts at
 * zero. An element with no height slider has no height to drag, and is left as it is.
 */
export function resizePatch(
  sliders: SizeSliders,
  start: DragStart,
  axis: "w" | "h",
  delta: number,
  keepRatio: boolean,
): Pick<ElementPatch, "w" | "h"> {
  const { w: wSpec, h: hSpec } = sliders;
  if (axis === "w") {
    const w = fit(wSpec, start.w + delta);
    if (!keepRatio || hSpec === undefined || start.w === 0 || start.h === 0) return { w };
    return { w, h: fit(hSpec, (start.h * w) / start.w) };
  }
  if (hSpec === undefined) return {};
  const h = fit(hSpec, start.h + delta);
  if (!keepRatio || start.w === 0 || start.h === 0) return { h };
  return { h, w: fit(wSpec, (start.w * h) / start.h) };
}
