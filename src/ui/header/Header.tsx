import type { JSX } from "react";
import type { Analysis } from "../../core/analysis";
import { dimensionsText } from "./dimensions";

/** The page title with the profile's name, code and measures. */
export function Header({ analysis, count }: { analysis: Analysis; count: number }): JSX.Element {
  const { naming, profile } = analysis;
  return (
    <header className="header">
      <div className="intro">
        <h1>Molding Profile Designer</h1>
        <p>
          Build a molding profile for a hand plane from thirteen elements, and check it against the
          planes you would cut it with. Board edge on the left, viewed from the rear of the plane.
          Names and codes after John Whelan’s systematic naming (<em>The Wooden Plane</em>, 1993,
          appendix 2).
        </p>
      </div>
      <div className="result" aria-live="polite">
        <div className="name">
          {naming.name} <span className="code">({naming.code})</span>
        </div>
        <p>{dimensionsText(profile, count)}</p>
        {naming.global.map((n) => (
          <p key={n.text} className="global">
            i {n.text}
          </p>
        ))}
      </div>
    </header>
  );
}
