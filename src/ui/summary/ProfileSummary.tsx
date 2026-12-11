import type { JSX } from "react";
import type { Analysis } from "../../core/analysis";
import type { ProfileElement } from "../../core/element";
import type { BoardLayout } from "../../core/geometry/board";
import { FootnoteMark } from "../sources/NamingFootnote";
import type { CodeVariants } from "../../core/naming/codes";
import { nameTwoSidedWithCodes } from "../../core/naming/twoSided";
import { DEFAULT_NAMING_OPTIONS } from "../../core/naming/whelan";
import type { RightSide } from "../../core/sides";
import { builtRight } from "../../core/sides";
import { hasCenter } from "../../core/sides";
import { boardDimensionsText } from "./dimensions";
import { dimensionsText } from "./dimensions";

/** What the summary and the printed template call a profile: its name, codes and measures. */
export interface ProfileTitle {
  readonly name: string;
  readonly codes: CodeVariants;
  readonly measures: string;
}

/**
 * The profile's title: for a one-sided profile its own name, codes and measures; for a two-sided
 * one, Whelan's name for the whole molding and the board's width and depth.
 */
export function profileTitle(
  els: ReadonlyArray<ProfileElement>,
  right: RightSide,
  analysis: Analysis,
  codes: CodeVariants,
  board: BoardLayout,
): ProfileTitle {
  const other = builtRight(els, right);
  if (other === undefined) {
    return {
      name: analysis.naming.name,
      codes,
      measures: dimensionsText(analysis.profile, els.length),
    };
  }
  const n = nameTwoSidedWithCodes(els, right, board, DEFAULT_NAMING_OPTIONS);
  const count = els.length + other.length + (hasCenter(right.center) ? 1 : 0);
  return { name: n.name, codes: n.codes, measures: boardDimensionsText(board, count) };
}

/**
 * The profile's name and code, with a mark for the footnote crediting Whelan's systematic
 * naming, and its measures, shown with the drawing.
 */
export function ProfileSummary({ title }: { title: ProfileTitle }): JSX.Element {
  return (
    <div className="profile-summary" aria-live="polite">
      <div className="name">
        <span className="title-text">
          {title.name} <span className="code">({title.codes.withSteps})</span>
        </span>
        <FootnoteMark />
      </div>
      <p>{title.measures}</p>
    </div>
  );
}
