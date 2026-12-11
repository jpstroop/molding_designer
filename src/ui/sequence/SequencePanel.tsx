import type { Dispatch } from "react";
import type { JSX } from "react";
import type { RefObject } from "react";
import { useState } from "react";
import type { Analysis } from "../../core/analysis";
import type { ProfileElement } from "../../core/element";
import type { RightSide } from "../../core/sides";
import { CENTER_ID } from "../../core/sides";
import { isTwoSided } from "../../core/sides";
import { toCenter } from "../../core/sides";
import type { DragSource } from "../drag/dragSource";
import type { DesignerAction } from "../state/designer";
import { CenterCard } from "./CenterCard";
import { RightSidePanel } from "./RightSidePanel";
import { SideList } from "./SideList";

function CenterSection({
  left,
  right,
  selected,
  dispatch,
  drag,
}: {
  left: ReadonlyArray<ProfileElement>;
  right: RightSide;
  selected: number | undefined;
  dispatch: Dispatch<DesignerAction>;
  drag: RefObject<DragSource | undefined>;
}): JSX.Element {
  return (
    <section className="center-side" aria-labelledby="center-heading">
      <h2 className="heading" id="center-heading">
        Center <span className="aside">· on the center line, between the sides</span>
      </h2>
      <CenterCard
        c={right.center}
        selected={selected === CENTER_ID}
        dispatch={dispatch}
        drag={drag}
        accepts={(source) => toCenter(left, right, source) !== undefined}
      />
    </section>
  );
}

/**
 * One card per element, innermost first: the left side, then for a two-sided profile the center
 * element and the right side. `rightAnalysis` is of the right side's own elements.
 */
export function SequencePanel({
  left,
  analysis,
  right,
  rightAnalysis,
  selected,
  dispatch,
  drag,
}: {
  left: ReadonlyArray<ProfileElement>;
  analysis: Analysis;
  right: RightSide;
  rightAnalysis: Analysis;
  selected: number | undefined;
  dispatch: Dispatch<DesignerAction>;
  drag: RefObject<DragSource | undefined>;
}): JSX.Element {
  const [collapsed, setCollapsed] = useState<ReadonlySet<number>>(new Set());
  const all = [...left, ...right.elements];
  const twoSided = isTwoSided(right);
  const allCollapsed = all.length > 0 && all.every((e) => collapsed.has(e.id));
  const toggle = (id: number): void => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  };

  return (
    <section className="panel sequence" aria-label="Sequence">
      <div className="sequence-bar">
        <h2 className="heading">Sequence · innermost first</h2>
        {all.length > 0 && (
          <button
            type="button"
            className="button"
            onClick={() => {
              setCollapsed(allCollapsed ? new Set() : new Set(all.map((e) => e.id)));
            }}
          >
            {allCollapsed ? "Expand all" : "Collapse all"}
          </button>
        )}
      </div>
      {left.length === 0 && <p className="empty">Empty. Add an element from the palette.</p>}
      <SideList
        side="left"
        twoSided={twoSided}
        elements={left}
        analysis={analysis}
        selected={selected}
        collapsed={collapsed}
        onToggle={toggle}
        dispatch={dispatch}
        drag={drag}
      />
      {twoSided && (
        <CenterSection
          left={left}
          right={right}
          selected={selected}
          dispatch={dispatch}
          drag={drag}
        />
      )}
      <RightSidePanel
        right={right}
        analysis={rightAnalysis}
        selected={selected}
        collapsed={collapsed}
        onToggle={toggle}
        dispatch={dispatch}
        drag={drag}
      />
    </section>
  );
}
