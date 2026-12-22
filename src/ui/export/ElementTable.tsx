import type { JSX } from "react";
import type { ProfileSides } from "../state/profileDescription";
import { describeProfile } from "../state/profileDescription";
import { ElementRows } from "./ElementRows";
import { SideHeading } from "./ElementRows";

/** How many rows an element table has for elements and for side headings, its header row aside. */
export interface TableRows {
  readonly elements: number;
  readonly headings: number;
}

/** Counts the rows {@link ElementTable} gives a profile. */
export function tableRows(profile: ProfileSides): TableRows {
  const { left, right } = profile;
  const { board, centerNaming } = describeProfile(profile);
  if (board.right === undefined) return { elements: left.length, headings: 0 };
  const center = centerNaming === undefined ? 0 : 1;
  const listed = right.mirror ? 0 : right.elements.length;
  return { elements: left.length + center + listed, headings: 2 + center };
}

/**
 * The template's table of the elements, innermost first, with their codes and sizes. A two-sided
 * profile's sides and center go under their own headings; a mirrored right side is noted, not
 * listed.
 */
export function ElementTable({ profile }: { readonly profile: ProfileSides }): JSX.Element {
  const { left, right } = profile;
  const { analysis, rightAnalysis, board, centerNaming } = describeProfile(profile);
  const twoSided = board.right !== undefined;
  return (
    <table className="template-elements">
      <thead>
        <tr>
          <th>#</th>
          <th>Element</th>
          <th>Code</th>
          <th>Sizes</th>
        </tr>
      </thead>
      <tbody>
        {twoSided && <SideHeading text="Left side" />}
        <ElementRows elements={left} naming={analysis.naming} twoSided={twoSided} />
        {centerNaming !== undefined && (
          <>
            <SideHeading text="Center" />
            <ElementRows elements={[right.center]} naming={centerNaming} twoSided center />
          </>
        )}
        {twoSided && (
          <SideHeading
            text={right.mirror ? "Right side: the left side’s mirror image" : "Right side"}
          />
        )}
        {twoSided && !right.mirror && (
          <ElementRows elements={right.elements} naming={rightAnalysis.naming} twoSided />
        )}
      </tbody>
    </table>
  );
}
