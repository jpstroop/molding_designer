import type { ElementPatch } from "../../core/element";

/** A slider's or handle's change that the board face stopped: the element, and what it changes. */
export interface FaceStop {
  readonly id: number;
  readonly fields: ReadonlyArray<string>;
}

const NONE: ReadonlyArray<string> = [];

/** The fields of the element with `id` whose change the board face stopped. */
export function stoppedFields(stop: FaceStop | undefined, id: number): ReadonlyArray<string> {
  return stop?.id === id ? stop.fields : NONE;
}

/** The stop of `patch` to the element with `id`: `last` itself when it is the same one. */
export function faceStopOf(last: FaceStop | undefined, id: number, patch: ElementPatch): FaceStop {
  const fields = Object.keys(patch);
  const was = stoppedFields(last, id);
  const same = was.length === fields.length && fields.every((f) => was.includes(f));
  return last !== undefined && same ? last : { id, fields };
}
