import type { ProfileElement } from "../../core/element";
import { createElements } from "../../core/element";
import { ONE_SIDED } from "../../core/sides";
import { SIXTEENTH } from "../../core/units";
import type { ProfileSides } from "./profileDescription";

/** The profile a new session starts with: FILLET, REVERSE OGEE and FILLET, all dropped. */
export const START: ReadonlyArray<ProfileElement> = createElements([
  { type: "fillet", w: 3 * SIXTEENTH, step: -SIXTEENTH },
  { type: "reverseOgee", w: 0.75, h: 0.5, step: -SIXTEENTH },
  { type: "fillet", w: 3 * SIXTEENTH, step: -SIXTEENTH },
]);

/** The sample, shown untitled when there is no profile to reopen. */
export const SAMPLE: ProfileSides = { left: START, right: ONE_SIDED };
