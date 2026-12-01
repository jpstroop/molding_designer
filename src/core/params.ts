import type { Element } from "./element";
import type { ElementType } from "./element";
import { SIXTEENTH } from "./units";
import { THIRTY_SECOND } from "./units";

/** A numeric element field that has a slider. */
export type ParamKey = "w" | "h" | "r" | "step";

/** One slider: which field it sets, its JSON key, label and range. */
export interface ParamSpec {
  readonly key: ParamKey;
  readonly json: string;
  readonly label: string;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  /** The innermost element's step, shown as a positive depth below the board face. */
  readonly invert: boolean;
  /** A step shown as ↑ raised, ↓ dropped or level. */
  readonly signed: boolean;
}

function spec(
  key: ParamKey,
  json: string,
  label: string,
  min: number,
  max: number,
  step: number = SIXTEENTH,
): ParamSpec {
  return { key, json, label, min, max, step, invert: false, signed: false };
}

const WIDTH = spec("w", "width", "Width", SIXTEENTH, 3);
const CENTER_FLAT = spec("w", "width", "Width", 0, 4);
const INNER_STEP: ParamSpec = { ...spec("step", "step", "Below board face", 0, 1), invert: true };
const STEP: ParamSpec = { ...spec("step", "step", "Step ↑ raised ↓ dropped", -1, 1), signed: true };

function shapeSpecs(e: Pick<Element, "type" | "mod">): ReadonlyArray<ParamSpec> {
  const type: ElementType = e.type;
  switch (type) {
    case "fillet":
      return [WIDTH];
    case "bevel":
      return [WIDTH, spec("h", "rise", "Rise", -2, 2)];
    case "quirk":
      return [
        spec("h", "depth", "Depth", SIXTEENTH, 1),
        spec("w", "bottomWidth", "Bottom width", 0, 0.25, THIRTY_SECOND),
      ];
    case "ovolo":
    case "cove":
      return [WIDTH, spec("h", "rise", "Rise", SIXTEENTH, 2)];
    case "ogee":
    case "reverseOgee": {
      const lying = e.mod === "lying";
      return [WIDTH, spec("h", "rise", lying ? "Crest to trough" : "Rise", SIXTEENTH, 2)];
    }
    case "bead":
    case "beak":
    case "gothicBead":
      return [WIDTH, spec("h", "height", "Height", SIXTEENTH, 1.5)];
    case "flute":
      return [WIDTH, spec("h", "depth", "Depth", SIXTEENTH, 1.5)];
    case "scotia":
      return [
        WIDTH,
        spec("h", "depth", "Depth", SIXTEENTH, 1),
        spec("r", "innerRise", "Inner end higher", 0, 1.5),
      ];
    case "astragal":
      return [
        spec("w", "diameter", "Diameter", SIXTEENTH, 2),
        spec("h", "filletWidth", "Fillet width", 0, 0.5),
      ];
  }
}

/**
 * The sliders for an element, ending with its step. The innermost element's step slider reads
 * as a depth below the board face.
 */
export function paramSpecs(
  e: Pick<Element, "type" | "mod">,
  innermost: boolean,
): ReadonlyArray<ParamSpec> {
  return [...shapeSpecs(e), innermost ? INNER_STEP : STEP];
}

/**
 * The sliders for the center element of a two-sided profile: its shape only, since
 * it has no step. A fillet there may have no width, which puts the two sides back to back.
 */
export function centerSpecs(e: Pick<Element, "type" | "mod">): ReadonlyArray<ParamSpec> {
  return e.type === "fillet" ? [CENTER_FLAT] : shapeSpecs(e);
}
