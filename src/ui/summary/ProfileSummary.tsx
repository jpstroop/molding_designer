import type { JSX } from "react";
import type { Analysis } from "../../core/analysis";
import { dimensionsText } from "./dimensions";

/**
 * The profile's name and code, credited to Whelan's systematic naming, its measures and any
 * profile-wide naming notes, shown with the drawing.
 */
export function ProfileSummary({
  analysis,
  count,
}: {
  analysis: Analysis;
  count: number;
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
      {naming.global.map((n) => (
        <p key={n.text} className="global">
          i {n.text}
        </p>
      ))}
    </div>
  );
}
