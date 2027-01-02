import type { ProfileElement } from "../../core/element";
import type { NamingResult } from "../../core/naming/whelan";
import type { ProfileSides } from "../state/profileDescription";
import { describeProfile } from "../state/profileDescription";
import { elementSizes } from "./elementSizes";

/** The header of each of the template's table's columns. */
export const TABLE_HEADER = {
  mark: "#",
  label: "Element",
  code: "Code",
  sizes: "Sizes",
} as const;

/** An element's row in the template's table, beside its label and code. */
export interface ElementRow {
  readonly id: number;
  /** Its number on its side, or ℄ for the center element. */
  readonly mark: string;
  readonly sizes: string;
}

/** Part of the template's table: one side's elements, or the center one. */
export interface TableSection {
  /** The heading over its rows; undefined for a one-sided profile, which has none. */
  readonly heading: string | undefined;
  /** The label and code of each row, in order. */
  readonly naming: NamingResult;
  readonly rows: ReadonlyArray<ElementRow>;
}

function sideRows(
  elements: ReadonlyArray<ProfileElement>,
  twoSided: boolean,
): ReadonlyArray<ElementRow> {
  return elements.map((e, k) => ({
    id: e.id,
    mark: String(k + 1),
    sizes: elementSizes(e, { innermost: k === 0 && !twoSided }),
  }));
}

/**
 * What the template's table lists, innermost element first. A two-sided profile's sides and center
 * go under their own headings; a mirrored right side is noted, not listed. The innermost element of
 * a one-sided profile gives its depth below the board face.
 */
export function tableSections(profile: ProfileSides): ReadonlyArray<TableSection> {
  const { left, right } = profile;
  const { analysis, rightAnalysis, board, centerNaming } = describeProfile(profile);
  const { naming } = analysis;
  if (board.right === undefined) {
    return [{ heading: undefined, naming, rows: sideRows(left, false) }];
  }
  const { center } = right;
  const centerRow = { id: center.id, mark: "℄", sizes: elementSizes(center, undefined) };
  return [
    { heading: "Left side", naming, rows: sideRows(left, true) },
    ...(centerNaming === undefined
      ? []
      : [{ heading: "Center", naming: centerNaming, rows: [centerRow] }]),
    right.mirror
      ? { heading: "Right side: the left side’s mirror image", naming, rows: [] }
      : {
          heading: "Right side",
          naming: rightAnalysis.naming,
          rows: sideRows(right.elements, true),
        },
  ];
}
