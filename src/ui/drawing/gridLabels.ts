import type { Point } from "../../core/geometry/primitives";
import { frac } from "../../core/units";
import type { GridMark } from "./grid";
import { LINES_PER_INCH } from "./grid";

/** How many of a grid's lines in an inch have a label: one every 1⁄2″. */
export const LABELS_PER_INCH = 2;

const LABEL_SPACING = LINES_PER_INCH / LABELS_PER_INCH;

/**
 * The label of one grid line, `at` sixteenths from the origin as in {@link GridMark}, and the
 * line's start in the core's coordinates, which the label goes beside.
 */
export interface GridLabel {
  readonly axis: "x" | "y";
  readonly at: number;
  readonly from: Point;
  readonly text: string;
}

function labelsAlong(
  marks: ReadonlyArray<GridMark<string>>,
  axis: GridLabel["axis"],
  sign: 1 | -1,
): ReadonlyArray<GridLabel> {
  return marks
    .filter((m) => m.axis === axis && m.at % LABEL_SPACING === 0)
    .sort((a, b) => sign * (a.at - b.at))
    .map((m) => ({ axis, at: m.at, from: m.from, text: frac((sign * m.at) / LINES_PER_INCH) }));
}

/**
 * The labels of a grid's `marks`, every 1⁄2″: the distance across from the origin, left to right,
 * then the depth below it, from the origin down. Lines above the origin have none.
 */
export function gridLabels(marks: ReadonlyArray<GridMark<string>>): ReadonlyArray<GridLabel> {
  return [
    ...labelsAlong(marks, "x", 1),
    ...labelsAlong(marks, "y", -1).filter((label) => label.at <= 0),
  ];
}
