import type { ElementType } from "../elementType";

/** A numeric element field that a profile document writes. */
export type ParamKey = "w" | "h" | "r" | "sweep" | "step";

/** The key a numeric element field is written under in a profile document. */
export type ParamJsonKey =
  | "width"
  | "rise"
  | "depth"
  | "height"
  | "bottomWidth"
  | "innerRise"
  | "diameter"
  | "filletWidth"
  | "sweep"
  | "step";

/** One numeric element field and the key it is written under. */
export interface ParamField {
  readonly key: ParamKey;
  readonly json: ParamJsonKey;
}

const WIDTH: ParamField = { key: "w", json: "width" };
const RISE: ParamField = { key: "h", json: "rise" };
const HEIGHT: ParamField = { key: "h", json: "height" };
const DEPTH: ParamField = { key: "h", json: "depth" };
const SWEEP: ParamField = { key: "sweep", json: "sweep" };

/** The step field, which every element on a side has and the center element doesn't. */
export const STEP_FIELD: ParamField = { key: "step", json: "step" };

/** Each type's shape fields, in the order a document writes them; the step follows on a side. */
export const PARAM_FIELDS: Readonly<Record<ElementType, ReadonlyArray<ParamField>>> = {
  fillet: [WIDTH],
  bevel: [WIDTH, RISE],
  quirk: [DEPTH, { key: "w", json: "bottomWidth" }],
  ovolo: [WIDTH, RISE, SWEEP],
  cove: [WIDTH, RISE, SWEEP],
  ogee: [WIDTH, RISE],
  reverseOgee: [WIDTH, RISE, SWEEP],
  bead: [WIDTH, HEIGHT],
  beak: [WIDTH, HEIGHT],
  gothicBead: [WIDTH, HEIGHT],
  flute: [WIDTH, DEPTH],
  scotia: [WIDTH, DEPTH, { key: "r", json: "innerRise" }, SWEEP],
  astragal: [
    { key: "w", json: "diameter" },
    { key: "h", json: "filletWidth" },
  ],
};

/** The fields an element on a side writes: its shape's, then its step. */
export function sideFields(type: ElementType): ReadonlyArray<ParamField> {
  return [...PARAM_FIELDS[type], STEP_FIELD];
}
