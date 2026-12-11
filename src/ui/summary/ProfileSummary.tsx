import type { JSX } from "react";
import type { ProfileTitle } from "../../core/naming/title";
import { FootnoteMark } from "../sources/NamingFootnote";

/**
 * The profile's name and code, with a mark for the footnote crediting Whelan's systematic
 * naming, and its measures, shown with the drawing.
 */
export function ProfileSummary({
  title,
  measures,
}: {
  readonly title: ProfileTitle;
  readonly measures: string;
}): JSX.Element {
  return (
    <div className="profile-summary" aria-live="polite">
      <div className="name">
        <span className="title-text">
          {title.name} <span className="code">({title.codes.withSteps})</span>
        </span>
        <FootnoteMark />
      </div>
      <p>{measures}</p>
    </div>
  );
}
