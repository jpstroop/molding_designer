import type { Element } from "../../core/element";
import type { ElementPatch } from "../../core/element";
import type { ElementType } from "../../core/element";
import type { ParamKey } from "../../core/params";
import type { ParamSpec } from "../../core/params";
import { sliderValue } from "../sequence/sliderValue";
import { storedValue } from "../sequence/sliderValue";

/** The values a drag on the drawing starts from. */
export interface DragStart {
  readonly w: number;
  readonly h: number;
  readonly step: number;
}

const HEIGHTS: ReadonlySet<ElementType> = new Set<ElementType>([
  "bevel",
  "quirk",
  "ovolo",
  "bead",
  "cove",
  "flute",
  "scotia",
  "ogee",
  "reverseOgee",
  "beak",
  "gothicBead",
]);

/**
 * True when an element's `h` is a height on the drawing (a fillet has none; an astragal's `h` is
 * its fillet width). With the board face fixed, a larger `h` always moves the element's lower edge
 * down, whatever the type or modifier.
 */
export function hasHeight(e: Element): boolean {
  return HEIGHTS.has(e.type);
}

function requireSpec(specs: ReadonlyArray<ParamSpec>, key: ParamKey): ParamSpec {
  const spec = specs.find((s) => s.key === key);
  if (spec === undefined) throw new Error(`This element has no "${key}" to drag.`);
  return spec;
}

function fit(spec: ParamSpec, slider: number): number {
  return storedValue(spec, Math.min(spec.max, Math.max(spec.min, slider)));
}

/**
 * The step after dragging an element up by `up` inches (negative for down), snapped and kept in
 * the range of its step slider among `specs`. Up raises it; on the innermost element up brings it
 * nearer the board face.
 */
export function stepPatch(
  specs: ReadonlyArray<ParamSpec>,
  start: DragStart,
  up: number,
): Pick<ElementPatch, "step"> {
  const spec = requireSpec(specs, "step");
  const from = sliderValue(spec, start.step);
  return { step: fit(spec, spec.invert ? from - up : from + up) };
}

/**
 * The width after dragging the width handle right by `dx` inches, or the height after dragging
 * the height handle down by `dy` inches, kept in the range of its sliders `specs`. With
 * `keepRatio`, the other dimension scales by the same factor, when the element has both and
 * neither starts at zero.
 */
export function resizePatch(
  specs: ReadonlyArray<ParamSpec>,
  start: DragStart,
  axis: "w" | "h",
  delta: number,
  keepRatio: boolean,
): Pick<ElementPatch, "w" | "h"> {
  const wSpec = requireSpec(specs, "w");
  const hSpec = specs.find((s) => s.key === "h");
  if (axis === "w") {
    const w = fit(wSpec, start.w + delta);
    if (!keepRatio || hSpec === undefined || start.w === 0 || start.h === 0) return { w };
    return { w, h: fit(hSpec, (start.h * w) / start.w) };
  }
  const h = fit(requireSpec(specs, "h"), start.h + delta);
  if (!keepRatio || start.w === 0 || start.h === 0) return { h };
  return { h, w: fit(wSpec, (start.w * h) / start.h) };
}
