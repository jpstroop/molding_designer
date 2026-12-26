import { CONFIG } from "../../core/config";
import type { ParamSpec } from "./sliders";
import { SIXTEENTH } from "../../core/units";
import { degreesText } from "../../core/units";
import { frac } from "../../core/units";
import { frac32 } from "../../core/units";
import { snapTo } from "../../core/units";

/** The slider position for a stored value: the innermost step shows as a depth below the face. */
export function sliderValue(spec: ParamSpec, stored: number): number {
  return spec.invert ? Math.max(-stored, 0) : stored;
}

/** The stored value for a slider position, snapped to the slider's step. */
export function storedValue(spec: ParamSpec, slider: number): number {
  const v = snapTo(slider, spec.step);
  return spec.invert ? -v : v;
}

/** The multiples of `step` strictly between `from` and `to`, nearest `from` first. */
export function valuesBetween(step: number, from: number, to: number): ReadonlyArray<number> {
  const way = Math.sign(to - from);
  const first = Math.floor((way * from) / step + CONFIG.eps) + 1;
  const count = Math.max(Math.ceil((way * to) / step - CONFIG.eps) - first, 0);
  return Array.from({ length: count }, (_, i) => way * (first + i) * step);
}

/**
 * The readout beside a slider: ↑ raised, ↓ dropped or level for steps, degrees for a sweep, else a
 * fraction.
 */
export function sliderText(spec: ParamSpec, slider: number): string {
  if (spec.key === "sweep") return degreesText(slider);
  if (spec.signed) {
    if (slider > CONFIG.eps) return `↑ ${frac(slider)}`;
    if (slider < -CONFIG.eps) return `↓ ${frac(-slider)}`;
    return "level";
  }
  return spec.step < SIXTEENTH ? frac32(slider) : frac(slider);
}
