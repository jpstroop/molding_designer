import type { ProfileElement } from "../../core/element";
import { isFullSweep } from "../../core/sweep";
import type { ParamSpec } from "./sliders";
import { paramSpecs } from "./sliders";
import type { StepPlace } from "./sliders";
import { sliderText } from "./sliderValue";
import { sliderValue } from "./sliderValue";

/**
 * A collapsed card's one-line summary of its sliders: "Width 3⁄16″ · ↓ 1⁄16″". Steps read on their
 * own, since the arrow says what they are.
 */
export function cardBrief(e: ProfileElement, place: StepPlace): string {
  return specsBrief(e, paramSpecs(e, place));
}

/** The settings of `e` that the sliders `specs` show, one after another, without a full sweep. */
export function specsBrief(e: ProfileElement, specs: ReadonlyArray<ParamSpec>): string {
  return briefLine(specTexts(e, specs));
}

/** Each setting of `e` that the sliders `specs` show, without a full sweep. */
export function specTexts(
  e: ProfileElement,
  specs: ReadonlyArray<ParamSpec>,
): ReadonlyArray<string> {
  return specs
    .filter((s) => !isFullSweep(e, s.key))
    .map((s) => {
      const text = sliderText(s, sliderValue(s, e[s.key]));
      return s.signed ? text : `${s.label} ${text}`;
    });
}

/** Puts an element's settings on one line. */
export function briefLine(texts: ReadonlyArray<string>): string {
  return texts.join(" · ");
}
