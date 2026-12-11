import type { JSX } from "react";
import { useState } from "react";
import { CENTER_ID } from "../../core/sides";
import { isTwoSided } from "../../core/sides";
import { toCenter } from "../../core/sides";
import type { ProfileSides } from "../state/profileDescription";
import { describeProfile } from "../state/profileDescription";
import { CenterCard } from "./CenterCard";
import { RightSidePanel } from "./RightSidePanel";
import { SideList } from "./SideList";

function CenterSection({
  profile,
  selected,
}: {
  readonly profile: ProfileSides;
  readonly selected: number | undefined;
}): JSX.Element {
  const { left, right } = profile;
  return (
    <section className="center-side" aria-labelledby="center-heading">
      <h2 className="dtaw-heading" id="center-heading">
        Center <span className="aside">· on the center line, between the sides</span>
      </h2>
      <CenterCard
        c={right.center}
        selected={selected === CENTER_ID}
        accepts={(source) => toCenter(left, right, source) !== undefined}
      />
    </section>
  );
}

/**
 * One card per element, innermost first: the left side, then for a two-sided profile the center
 * element and the right side.
 */
export function SequencePanel({
  profile,
  selected,
}: {
  readonly profile: ProfileSides;
  readonly selected: number | undefined;
}): JSX.Element {
  const { left, right } = profile;
  const { analysis, rightAnalysis } = describeProfile(profile);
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
    <section className="dtaw-panel sequence" aria-label="Sequence">
      <div className="sequence-bar">
        <h2 className="dtaw-heading">Sequence · innermost first</h2>
        {all.length > 0 && (
          <button
            type="button"
            className="dtaw-button"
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
      />
      {twoSided && (
        <>
          <CenterSection profile={profile} selected={selected} />
          <RightSidePanel
            right={right}
            analysis={rightAnalysis}
            selected={selected}
            collapsed={collapsed}
            onToggle={toggle}
          />
        </>
      )}
    </section>
  );
}
