import type { ProfileElement } from "../../core/element";
import type { BoardLayout } from "../../core/geometry/board";
import type { Profile } from "../../core/geometry/build";
import { endDistances } from "../../core/geometry/endDistances";
import type { NamingResult } from "../../core/naming/whelan";
import type { ProfileSides } from "../state/profileDescription";
import { describeProfile } from "../state/profileDescription";
import type { DistanceTexts } from "./distanceTexts";
import { distanceTexts } from "./distanceTexts";
import { elementSizes } from "./elementSizes";

/** The header of each of the template's table's columns. */
export const TABLE_HEADER = {
  mark: "#",
  label: "Element",
  code: "Code",
  across: "Across",
  down: "Down",
  sizes: "Sizes",
} as const;

/** An element's row in the template's table, beside its label and code. */
export interface ElementRow extends DistanceTexts {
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
  { segments }: Profile,
  board: BoardLayout,
): ReadonlyArray<ElementRow> {
  return elements.map((e, k) => ({
    id: e.id,
    mark: String(k + 1),
    ...distanceTexts([...endDistances(board, segments.slice(k, k + 1).flat())].reverse()),
    sizes: elementSizes(e, { innermost: k === 0 && board.right === undefined }),
  }));
}

/**
 * What the template's table lists, innermost element first. A two-sided profile's sides and center
 * go under their own headings; a mirrored right side is noted, not listed. Every row gives its
 * distances from the same 0,0, at the left board edge: a side's from the inner end, the center's
 * from its left end. The innermost element of
 * a one-sided profile gives its depth below the board face.
 */
export function tableSections(profile: ProfileSides): ReadonlyArray<TableSection> {
  const { left, right } = profile;
  const { analysis, rightAnalysis, board, centerNaming } = describeProfile(profile);
  const { naming } = analysis;
  if (board.right === undefined) {
    return [{ heading: undefined, naming, rows: sideRows(left, board.left, board) }];
  }
  const { center } = right;
  const centerRow = {
    id: center.id,
    mark: "℄",
    ...distanceTexts(endDistances(board, board.center)),
    sizes: elementSizes(center, undefined),
  };
  return [
    { heading: "Left side", naming, rows: sideRows(left, board.left, board) },
    ...(centerNaming === undefined
      ? []
      : [{ heading: "Center", naming: centerNaming, rows: [centerRow] }]),
    right.mirror
      ? { heading: "Right side: the left side’s mirror image", naming, rows: [] }
      : {
          heading: "Right side",
          naming: rightAnalysis.naming,
          rows: sideRows(right.elements, board.right, board),
        },
  ];
}
