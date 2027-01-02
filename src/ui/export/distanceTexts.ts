import type { EndDistance } from "../../core/geometry/endDistances";
import { markedFrac32 } from "../../core/units";

/** An element's distances from 0,0 as the printed table gives them. */
export interface DistanceTexts {
  readonly across: string;
  readonly down: string;
}

const AT_FACE = markedFrac32(0);

function downText(down: number): string {
  const text = markedFrac32(Math.abs(down));
  return down < 0 && text !== AT_FACE ? `${text} above` : text;
}

function bothEnds(texts: ReadonlyArray<string>): string {
  return [...new Set(texts)].join(" to ");
}

/**
 * Writes the distances of an element's ends from 0,0 to the nearest thirty-second, in the order
 * given, once where both read the same. An end above the board face says so.
 */
export function distanceTexts(ends: ReadonlyArray<EndDistance>): DistanceTexts {
  return {
    across: bothEnds(ends.map(({ across }) => markedFrac32(across))),
    down: bothEnds(ends.map(({ down }) => downText(down))),
  };
}
