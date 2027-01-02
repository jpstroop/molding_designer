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

function sideText({ convex, radius }: ElementCurve): string {
  const side = convex ? "convex" : "concave";
  return radius === undefined ? `${side} elliptical` : `${side} radius ${fracAboveZero(radius)}`;
}

function capitalized(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The radius of each of an element's curves, or that it is elliptical; empty with no curve. */
function curveTexts(e: ProfileElement): ReadonlyArray<string> {
  const curves = elementCurves(e);
  const radii = curves.flatMap(({ radius }) => (radius === undefined ? [] : [radius]));
  if (curves.length === 0) return [];
  if (radii.length === 0) return ["Elliptical"];
  if (radii.length < curves.length) return [capitalized(curves.map(sideText).join(", "))];
  return [`${radii.length === 1 ? "Radius" : "Radii"} ${radii.map(fracAboveZero).join(" and ")}`];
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
