import type { CutCheck } from "./assess";

/** One plane a profile needs, with the elements it cuts (indexes, innermost first). */
export interface NeededPlane {
  readonly plane: string;
  readonly elements: ReadonlyArray<number>;
}

/**
 * The planes a profile needs, each on its own line in the cut check's order
 * (hollows, rounds, side-bead planes, then the rest), with the elements each one cuts.
 */
export function planesNeeded(cut: CutCheck): ReadonlyArray<NeededPlane> {
  return cut.tools.map((plane) => ({
    plane,
    elements: cut.elements.flatMap((e, k) => (e.tools.includes(plane) ? [k] : [])),
  }));
}
