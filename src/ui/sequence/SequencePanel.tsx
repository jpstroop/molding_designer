import type { JSX } from "react";
import { useState } from "react";
import { CENTER_ID } from "../../core/sides";
import { isTwoSided } from "../../core/sides";
import type { ProfileSides } from "../state/profileDescription";
import { describeProfile } from "../state/profileDescription";
import { CenterCard } from "./CenterCard";
import { centerAccepts } from "./CenterCard";
import { centerNotes } from "./CenterCard";
import { RightSidePanel } from "./RightSidePanel";
import type { CardFolds } from "./SideList";
import { SideList } from "./SideList";

const FOLDED: CardFolds = { collapsed: () => true, toggle: undefined };

function CenterSection({
  profile,
  selected,
  folded,
}: {
  readonly profile: ProfileSides;
  readonly selected: number | undefined;
  readonly folded: boolean;
}): JSX.Element {
  return (
    <section className="center-side" aria-labelledby="center-heading">
      <h2 className="dtaw-heading" id="center-heading">
        Center <span className="aside">· on the center line, between the sides</span>
      </h2>
      <CenterCard
        c={profile.right.center}
        notes={centerNotes(profile)}
        selected={selected === CENTER_ID}
        folded={folded}
        accepts={centerAccepts(profile)}
      />
    </section>
  );
}

/**
 * One card per element, innermost first: the left side, then for a two-sided profile the center
 * element and the right side. Each card can be collapsed and expanded, or all at once; when
 * `folded`, every card stays collapsed to one row, for reordering, and its settings and buttons
 * are on the selected element's card elsewhere.
 */
export function SequencePanel({
  profile,
  selected,
  folded,
}: {
  readonly profile: ProfileSides;
  readonly selected: number | undefined;
  readonly folded: boolean;
}): JSX.Element {
  const { left, right } = profile;
  const { analysis, rightAnalysis } = describeProfile(profile);
  const [collapsed, setCollapsed] = useState<ReadonlySet<number>>(new Set());
  const all = [...left, ...right.elements];
  const twoSided = isTwoSided(right);
  const allCollapsed = all.length > 0 && all.every((e) => collapsed.has(e.id));
  const folds: CardFolds = folded
    ? FOLDED
    : {
        collapsed: (id) => collapsed.has(id),
        toggle: (id): void => {
          setCollapsed((prev) => {
            const next = new Set(prev);
            if (!next.delete(id)) next.add(id);
            return next;
          });
        },
      };

  return (
    <section className="dtaw-panel sequence" aria-label="Sequence">
      <div className="sequence-bar">
        <h2 className="dtaw-heading">Sequence · innermost first</h2>
        {all.length > 0 && !folded && (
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
        folds={folds}
      />
      {twoSided && (
        <>
          <CenterSection profile={profile} selected={selected} folded={folded} />
          <RightSidePanel
            right={right}
            analysis={rightAnalysis}
            selected={selected}
            folds={folds}
          />
        </>
      )}
    </section>
  );
}
