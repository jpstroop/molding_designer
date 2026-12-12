import type { JSX } from "react";
import type { Analysis } from "../../core/analysis";
import type { RightSide } from "../../core/sides";
import { SideList } from "./SideList";

/**
 * The right side of a two-sided profile: its own cards, or a note that it mirrors the left side
 * and is edited through it. The switch in the drawing's heading chooses. `analysis` is of the
 * right side's own elements.
 */
export function RightSidePanel({
  right,
  analysis,
  selected,
  collapsed,
  onToggle,
}: {
  readonly right: RightSide;
  readonly analysis: Analysis;
  readonly selected: number | undefined;
  readonly collapsed: ReadonlySet<number>;
  readonly onToggle: (id: number) => void;
}): JSX.Element {
  return (
    <section className="right-side" aria-labelledby="right-side-heading">
      <h2 className="dtaw-heading" id="right-side-heading">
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
        />
      )}
    </section>
  );
}
