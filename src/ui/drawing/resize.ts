import type { ElementPatch } from "../../core/element";
import type { Adjustment } from "../../core/faceLimit";
import type { ParamSpec } from "../params/sliders";
import type { SizeSliders } from "../params/sliders";
import { sliderValue } from "../params/sliderValue";
import { storedValue } from "../params/sliderValue";
import { valuesBetween } from "../params/sliderValue";

/** What a drag on the drawing changes. */
export type DragPatch = Pick<ElementPatch, "w" | "h" | "step">;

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
 * The adjustment that started at `began` and takes a value from `from` to `to` in steps of `step`,
 * each value making the change `at` it. It passes through its start, for a drag that comes back.
 */
function adjustment(
  began: DragPatch,
  step: number,
  from: number,
  to: number,
  at: (value: number) => DragPatch,
): Adjustment<DragPatch> {
  return { patch: at(to), through: [began, ...valuesBetween(step, from, to).map(at)] };
}

/**
 * The step after dragging an element up by `up` inches (negative for down), snapped and kept in
 * the range of its step slider `spec`, widened to take in a step that starts beyond it. Up raises
 * it; on the innermost element up brings it nearer the board face.
 */
export function stepDrag(spec: ParamSpec, start: DragStart, up: number): Adjustment<DragPatch> {
  const from = sliderValue(spec, start.step);
  const range = { ...spec, min: Math.min(spec.min, from), max: Math.max(spec.max, from) };
  const step = fit(range, spec.invert ? from - up : from + up);
  return adjustment({ step: start.step }, spec.step, start.step, step, (v) => ({ step: v }));
}

/**
 * The width after dragging the width handle right by `dx` inches, or the height after dragging
 * the height handle down by `dy` inches, kept in the range of its `sliders`. With `keepRatio`, the
 * other dimension scales by the same factor, when the element has both and neither starts at
 * zero. An element with no height slider has no height to drag, and is left as it is. Each comes with the sizes
 * the drag passes through on the way.
 */
export function resizeDrag(
  sliders: SizeSliders,
  start: DragStart,
  axis: "w" | "h",
  delta: number,
  keepRatio: boolean,
): Adjustment<DragPatch> {
  const { w: wSpec, h: hSpec } = sliders;
  const { w: w0, h: h0 } = start;
  const both = keepRatio && w0 !== 0 && h0 !== 0;
  if (axis === "w") {
    const to = fit(wSpec, w0 + delta);
    return both && hSpec !== undefined
      ? adjustment({ w: w0, h: h0 }, wSpec.step, w0, to, (w) => ({
          w,
          h: fit(hSpec, (h0 * w) / w0),
        }))
      : adjustment({ w: w0 }, wSpec.step, w0, to, (w) => ({ w }));
  }
  if (hSpec === undefined) return { patch: {}, through: [] };
  const to = fit(hSpec, h0 + delta);
  return both
    ? adjustment({ w: w0, h: h0 }, hSpec.step, h0, to, (h) => ({
        h,
        w: fit(wSpec, (w0 * h) / h0),
      }))
    : adjustment({ h: h0 }, hSpec.step, h0, to, (h) => ({ h }));
}
