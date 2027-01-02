import type { ProfileElement } from "../../core/element";
import type { ElementCurve } from "../../core/geometry/elementCurves";
import { elementCurves } from "../../core/geometry/elementCurves";
import { fracAboveZero } from "../../core/units";
import { briefLine } from "../params/cardBrief";
import { specTexts } from "../params/cardBrief";
import type { StepPlace } from "../params/sliders";
import { centerSpecs } from "../params/sliders";
import { shapeSpecs } from "../params/sliders";
import { stepSpec } from "../params/sliders";

/** Which of an element's two curves one is, listed `k`th: a scotia's by its end, a beak's by its side. */
function curveName({ type }: ProfileElement, { convex }: ElementCurve, k: number): string {
  if (type === "scotia") return k === 0 ? "inner end" : "other";
  return convex ? "convex" : "concave";
}

function curveText({ radius }: ElementCurve): string {
  return radius === undefined ? "elliptical" : `radius ${fracAboveZero(radius)}`;
}

function capitalized(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * The radius of each of an element's curves, or that it is elliptical; empty with no curve. Two
 * curves that read the same are given once, and two that differ say which is which.
 */
function curveTexts(e: ProfileElement): ReadonlyArray<string> {
  const curves = elementCurves(e);
  const texts = curves.map(curveText);
  if (new Set(texts).size < 2) return texts.slice(0, 1).map(capitalized);
  return [capitalized(curves.map((c, k) => `${curveName(e, c, k)} ${curveText(c)}`).join(", "))];
}

/**
 * An element's sizes as the printed table gives them: its own sizes and sweep, the radius of its
 * curves, and its step at `place`. The center element, whose place is undefined, has no step.
 */
export function elementSizes(e: ProfileElement, place: StepPlace | undefined): string {
  return briefLine(
    place === undefined
      ? [...specTexts(e, centerSpecs(e)), ...curveTexts(e)]
      : [...specTexts(e, shapeSpecs(e)), ...curveTexts(e), ...specTexts(e, [stepSpec(place)])],
  );
}
