import type { ProfileElement } from "./element";
import type { ElementType } from "./elementType";
import { SIXTEENTH } from "./units";
import { THIRTY_SECOND } from "./units";

/** A numeric element field that has a slider. */
export type ParamKey = "w" | "h" | "r" | "step";

/** The key a slider's setting is written under in a profile document. */
export type ParamJsonKey =
  | "width"
  | "rise"
  | "depth"
  | "height"
  | "bottomWidth"
  | "innerRise"
  | "diameter"
  | "filletWidth"
  | "step";

/** One slider: which field it sets, its JSON key, label and range. */
export interface ParamSpec {
  readonly key: ParamKey;
  readonly json: ParamJsonKey;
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
  json: ParamJsonKey,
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

/** The sliders a drag on the drawing sets: the width, and the height where there is one. */
export interface SizeSliders {
  readonly w: ParamSpec;
  readonly h: ParamSpec | undefined;
}

interface ShapeSliders extends SizeSliders {
  readonly list: ReadonlyArray<ParamSpec>;
}

function sized(w: ParamSpec, h?: ParamSpec, r?: ParamSpec): ShapeSliders {
  return { w, h, list: [w, ...(h === undefined ? [] : [h]), ...(r === undefined ? [] : [r])] };
}

function shapeSliders(e: Pick<ProfileElement, "type" | "mod">): ShapeSliders {
  const type: ElementType = e.type;
  switch (type) {
    case "fillet":
      return sized(WIDTH);
    case "bevel":
      return sized(WIDTH, spec("h", "rise", "Rise", -2, 2));
    case "quirk": {
      const h = spec("h", "depth", "Depth", SIXTEENTH, 1);
      const w = spec("w", "bottomWidth", "Bottom width", 0, 0.25, THIRTY_SECOND);
      return { w, h, list: [h, w] };
    }
    case "ovolo":
    case "cove":
      return sized(WIDTH, spec("h", "rise", "Rise", SIXTEENTH, 2));
    case "ogee":
    case "reverseOgee": {
      const lying = e.mod === "lying";
      return sized(WIDTH, spec("h", "rise", lying ? "Crest to trough" : "Rise", SIXTEENTH, 2));
    }
    case "bead":
    case "beak":
    case "gothicBead":
      return sized(WIDTH, spec("h", "height", "Height", SIXTEENTH, 1.5));
    case "flute":
      return sized(WIDTH, spec("h", "depth", "Depth", SIXTEENTH, 1.5));
    case "scotia":
      return sized(
        WIDTH,
        spec("h", "depth", "Depth", SIXTEENTH, 1),
        spec("r", "innerRise", "Inner end higher", 0, 1.5),
      );
    case "astragal":
      return sized(
        spec("w", "diameter", "Diameter", SIXTEENTH, 2),
        spec("h", "filletWidth", "Fillet width", 0, 0.5),
      );
  }
}

/**
 * Where an element sits on its side: `innermost` for the one whose step slider reads as a depth
 * below the board face.
 */
export interface StepPlace {
  readonly innermost: boolean;
}

/**
 * The step slider: the innermost element's reads as a depth below the board face, any other's as
 * raised or dropped.
 */
export function stepSpec({ innermost }: StepPlace): ParamSpec {
  return innermost ? INNER_STEP : STEP;
}

/** The width and height sliders of an element, or of the center element with `center`. */
export function sizeSliders(
  e: Pick<ProfileElement, "type" | "mod">,
  { center }: { readonly center: boolean },
): SizeSliders {
  if (center && e.type === "fillet") return { w: CENTER_FLAT, h: undefined };
  const { w, h } = shapeSliders(e);
  return { w, h };
}

/**
 * The sliders for an element, ending with its step. The innermost element's step slider reads
 * as a depth below the board face.
 */
export function paramSpecs(
  e: Pick<ProfileElement, "type" | "mod">,
  { innermost }: StepPlace,
): ReadonlyArray<ParamSpec> {
  return [...shapeSliders(e).list, stepSpec({ innermost })];
}

/**
 * The sliders for the center element of a two-sided profile: its shape only, since
 * it has no step. A fillet there may have no width, which puts the two sides back to back.
 */
export function centerSpecs(e: Pick<ProfileElement, "type" | "mod">): ReadonlyArray<ParamSpec> {
  return e.type === "fillet" ? [CENTER_FLAT] : shapeSliders(e).list;
}
