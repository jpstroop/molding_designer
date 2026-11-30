import type { Dispatch } from "react";
import type { JSX } from "react";
import type { Analysis } from "../../core/analysis";
import { planesNeeded } from "../../core/cutcheck/needed";
import type { DesignerAction } from "../state/designer";
import { plural } from "../plural";
import { cutSummary } from "./cutSummary";
import { elementsText } from "./elementsText";

/**
 * The planes a profile needs: a summary, each plane on its own line with the
 * elements it cuts, any profile-wide notes, and, when any curve can be snapped, a button that
 * snaps them all to standard planes.
 */
export function PlanesNeededPanel({
  analysis,
  count,
  snappable,
  dispatch,
}: {
  analysis: Analysis;
  count: number;
  snappable: number;
  dispatch: Dispatch<DesignerAction>;
}): JSX.Element {
  const { cut, naming } = analysis;
  const summary = cutSummary(cut, count);
  const needed = planesNeeded(cut);
  return (
    <section className="panel planes" aria-labelledby="planes-heading">
      <h2 className="heading" id="planes-heading">
        Planes needed{" "}
        <span className="aside">· one standard plane per curve, from the full set</span>
      </h2>
      <p className={`summary level-${summary.level}`} role="status">
        {summary.text}
      </p>
      {needed.length > 0 && (
        <ul className="planes-list">
          {needed.map((n) => (
            <li key={n.plane}>
              <span className="plane">{n.plane}</span>
              {n.elements.length > 0 && (
                <span className="for">{elementsText(n.elements, naming.codes)}</span>
              )}
            </li>
          ))}
        </ul>
      )}
      {cut.global.map((n) => (
        <p key={n.text} className="global">
          ! {n.text}
        </p>
      ))}
      {snappable > 0 && (
        <div>
          <button
            type="button"
            className="button"
            onClick={() => {
              dispatch({ type: "snapAll" });
            }}
          >
            Snap {plural(snappable, "curve")} to standard planes
          </button>
        </div>
      )}
    </section>
  );
}
