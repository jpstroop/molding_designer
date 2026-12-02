import type { Dispatch } from "react";
import type { JSX } from "react";
import type { RefObject } from "react";
import type { Analysis } from "../../core/analysis";
import type { RightSide } from "../../core/sides";
import type { DragSource } from "../drag";
import type { DesignerAction } from "../state/designer";
import { SideList } from "./SideList";

/**
 * The right side of a two-sided profile: mirror the left side, or give the right
 * side elements of its own. A mirrored right side is edited through the left side. `analysis` is of the right side's own elements.
 */
export function RightSidePanel({
  right,
  analysis,
  selected,
  collapsed,
  onToggle,
  dispatch,
  drag,
}: {
  right: RightSide;
  analysis: Analysis;
  selected: number | undefined;
  collapsed: ReadonlySet<number>;
  onToggle: (id: number) => void;
  dispatch: Dispatch<DesignerAction>;
  drag: RefObject<DragSource | undefined>;
}): JSX.Element {
  const twoSided = right.mirror || right.elements.length > 0;
  return (
    <section className="right-side" aria-labelledby="right-side-heading">
      <div className="sequence-bar">
        <h2 className="heading" id="right-side-heading">
          Right side{" "}
          <span className="aside">
            · {right.mirror ? "mirror of the left" : twoSided ? "innermost first" : "none"}
          </span>
        </h2>
        <label className="check">
          <input
            type="checkbox"
            checked={right.mirror}
            onChange={(ev) => {
              dispatch({ type: "mirror", on: ev.target.checked });
            }}
          />
          Mirror
        </label>
      </div>
      {right.mirror ? (
        <p className="empty">The right side mirrors the left; edit it through the left side.</p>
      ) : (
        <>
          {right.elements.length === 0 && (
            <p className="empty">
              Empty. Drag an element to the edge below, or{" "}
              <button
                type="button"
                className="button"
                onClick={() => {
                  dispatch({ type: "copyLeft" });
                }}
              >
                Copy the left side
              </button>
            </p>
          )}
          <SideList
            side="right"
            twoSided
            els={right.elements}
            analysis={analysis}
            selected={selected}
            collapsed={collapsed}
            onToggle={onToggle}
            dispatch={dispatch}
            drag={drag}
          />
        </>
      )}
    </section>
  );
}
