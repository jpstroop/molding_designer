import type { JSX } from "react";
import type { Analysis } from "../../core/analysis";
import { dimensionsText } from "./dimensions";

/**
 * The profile's name and code, credited to Whelan's systematic naming, and its measures, shown
 * with the drawing. For now the name and measures describe the left side of a
 * two-sided profile, and a note says so.
 */
export function ProfileSummary({
  analysis,
  count,
  twoSided,
}: {
  analysis: Analysis;
  count: number;
  twoSided: boolean;
}): JSX.Element {
  const { naming, profile } = analysis;
  return (
    <div className="profile-summary" aria-live="polite">
      <div className="name">
        {naming.name} <span className="code">({naming.code})</span>
      </div>
      <p className="credit">
        Name and code after John Whelan’s systematic naming (<em>The Wooden Plane</em>, 1993,
        appendix 2)
      </p>
      <p>{dimensionsText(profile, count)}</p>
      {twoSided && (
        <p className="note">
          Two-sided: the name, code and measures describe the left side for now.
        </p>
      )}
    </div>
  );
}
