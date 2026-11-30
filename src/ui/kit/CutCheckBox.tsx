import type { Dispatch } from "react";
import type { JSX } from "react";
import type { CutCheck } from "../../core/cutcheck/assess";
import type { DesignerAction } from "../state/designer";
import { cutSummary } from "./cutSummary";

/** The cut check's switch, summary, planes used and snap button. */
export function CutCheckBox({
  cut,
  count,
  checkOn,
  dispatch,
}: {
  cut: CutCheck;
  count: number;
  checkOn: boolean;
  dispatch: Dispatch<DesignerAction>;
}): JSX.Element {
  const summary = cutSummary(cut, count);
  return (
    <div className="cutcheck">
      <div className="top">
        <h3 className="heading">Cut check</h3>
        <label>
          <input
            type="checkbox"
            checked={checkOn}
            onChange={(ev) => {
              dispatch({ type: "check", on: ev.target.checked });
            }}
          />
          Check against my planes
        </label>
      </div>
      {checkOn && (
        <>
          <p className={`summary level-${summary.level}`} role="status">
            {summary.text}
          </p>
          <p className="tools">
            <strong>Planes used:</strong> {cut.tools.length > 0 ? cut.tools.join(" · ") : "none"}
          </p>
          {cut.global.map((n) => (
            <p key={n.text} className="global">
              ! {n.text}
            </p>
          ))}
          <div>
            <button
              type="button"
              className="button"
              onClick={() => {
                dispatch({ type: "snapAll" });
              }}
            >
              Snap true-circle curves to my planes
            </button>
          </div>
        </>
      )}
    </div>
  );
}
