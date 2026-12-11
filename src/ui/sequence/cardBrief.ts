import type { ProfileElement } from "../../core/element";
import type { ParamSpec } from "../../core/params";
import { paramSpecs } from "../../core/params";
import type { StepPlace } from "../../core/params";
import { sliderText } from "./sliderValue";
import { sliderValue } from "./sliderValue";

/**
 * A collapsed card's one-line summary of its sliders: "Width 3⁄16″ · ↓ 1⁄16″". Steps read on their
 * own, since the arrow says what they are.
 */
export function cardBrief(e: ProfileElement, place: StepPlace): string {
  return specsBrief(e, paramSpecs(e, place));
}

/** The settings of `e` that the sliders `specs` show, one after another. */
export function specsBrief(e: ProfileElement, specs: ReadonlyArray<ParamSpec>): string {
  return specs
    .map((s) => {
      const text = sliderText(s, sliderValue(s, e[s.key]));
      return s.signed ? text : `${s.label} ${text}`;
    })
    .join(" · ");
}
