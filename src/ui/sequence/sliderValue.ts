import { CONFIG } from "../../core/config";
import type { ParamSpec } from "../../core/params";
import { SIXTEENTH } from "../../core/units";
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

/** The readout beside a slider: ↑ raised, ↓ dropped or level for steps, else a fraction. */
export function sliderText(spec: ParamSpec, slider: number): string {
  if (spec.signed) {
    if (slider > CONFIG.eps) return `↑ ${frac(slider)}`;
    if (slider < -CONFIG.eps) return `↓ ${frac(-slider)}`;
    return "level";
  }
  return spec.step < SIXTEENTH ? frac32(slider) : frac(slider);
}
