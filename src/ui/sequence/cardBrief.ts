import type { Element } from "../../core/element";
import { paramSpecs } from "../../core/params";
import { sliderText } from "./sliderValue";
import { sliderValue } from "./sliderValue";

/**
 * A collapsed card's one-line summary of its sliders: "Width 3⁄16″ · ↓ 1⁄16″". Steps read on their
 * own, since the arrow says what they are.
 */
export function cardBrief(e: Element, innermost: boolean): string {
  return paramSpecs(e, innermost)
    .map((s) => {
      const text = sliderText(s, sliderValue(s, e[s.key]));
      return s.signed ? text : `${s.label} ${text}`;
    })
    .join(" · ");
}
