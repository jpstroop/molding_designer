import type { Dispatch } from "react";
import type { JSX } from "react";
import type { RefObject } from "react";
import type { Analysis } from "../../core/analysis";
import type { RightSide } from "../../core/sides";
import { isTwoSided } from "../../core/sides";
import type { DragSource } from "../drag/dragSource";
import type { DesignerAction } from "../state/designer";
import { SideList } from "./SideList";

/**
 * The right side of a two-sided profile: its own cards, or a note that it mirrors
 * the left side and is edited through it. Nothing for a one-sided profile; the switch in the
 * drawing's heading chooses. `analysis` is of the right side's own elements.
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
}): JSX.Element | null {
  if (!isTwoSided(right)) return null;
  return (
    <section className="right-side" aria-labelledby="right-side-heading">
      <h2 className="heading" id="right-side-heading">
        Right side{" "}
        <span className="aside">· {right.mirror ? "mirror of the left" : "innermost first"}</span>
      </h2>
      {right.mirror ? (
        <p className="empty">The right side mirrors the left; edit it through the left side.</p>
      ) : (
        <SideList
          side="right"
          twoSided
          elements={right.elements}
          analysis={analysis}
          selected={selected}
          collapsed={collapsed}
          onToggle={onToggle}
          dispatch={dispatch}
          drag={drag}
        />
      )}
    </section>
  );
}
