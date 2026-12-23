import type { JSX } from "react";
import type { ReactNode } from "react";
import type { RefObject } from "react";
import { useEffect } from "react";
import { useRef } from "react";
import type { ProfileElement } from "../../core/element";
import type { Side } from "../../core/sides";
import { isTwoSided } from "../../core/sides";
import type { ProfileSides } from "../state/profileDescription";
import { describeProfile } from "../state/profileDescription";
import type { SelectedElement } from "../state/selectedElement";
import { selectedElement } from "../state/selectedElement";
import { CenterCard } from "./CenterCard";
import { centerAccepts } from "./CenterCard";
import { centerNotes } from "./CenterCard";
import { cardNaming } from "./ElementCard";
import { ElementCard } from "./ElementCard";
import { ElementPicker } from "./ElementPicker";
import { useListDrag } from "./SideList";

const SEQUENCE = ".sequence";

/**
 * A ref for the editor that scrolls it into view, below anything pinned above it, when the
 * selection changes while its top is out of sight; not when the change starts in the sequence,
 * where the selected card is already in view.
 */
function useRevealed(selected: number | undefined): RefObject<HTMLDivElement | null> {
  const ref = useRef<HTMLDivElement>(null);
  const shown = useRef(selected);
  const touched = useRef<EventTarget | null>(null);
  useEffect(() => {
    const touch = (ev: Event): void => {
      touched.current = ev.target;
    };
    document.addEventListener("pointerdown", touch, true);
    document.addEventListener("focusin", touch, true);
    return (): void => {
      document.removeEventListener("pointerdown", touch, true);
      document.removeEventListener("focusin", touch, true);
    };
  }, []);
  useEffect(() => {
    const was = shown.current;
    shown.current = selected;
    const editor = ref.current;
    if (was === selected || selected === undefined || editor === null) return;
    const from = touched.current;
    if (from instanceof Element && from.closest(SEQUENCE) !== null) return;
    const margin = Number.parseFloat(getComputedStyle(editor).scrollMarginTop);
    if (editor.getBoundingClientRect().top < margin) {
      editor.scrollIntoView({ block: "start" });
    }
  }, [selected]);
  return ref;
}

function SideCard({
  profile,
  side,
  k,
  e,
}: {
  readonly profile: ProfileSides;
  readonly side: Side;
  readonly k: number;
  readonly e: ProfileElement;
}): JSX.Element {
  const { analysis, rightAnalysis } = describeProfile(profile);
  const count = side === "left" ? profile.left.length : profile.right.elements.length;
  const drag = useListDrag(side, count);
  return (
    <ElementCard
      e={e}
      side={side}
      twoSided={isTwoSided(profile.right)}
      k={k}
      count={count}
      {...cardNaming(side === "left" ? analysis : rightAnalysis, k)}
      selected
      collapsed={false}
      onToggle={undefined}
      drag={drag.card(k)}
    />
  );
}

function SelectedCard({
  profile,
  shown,
}: {
  readonly profile: ProfileSides;
  readonly shown: SelectedElement;
}): JSX.Element {
  if (shown.kind === "center") {
    return (
      <CenterCard
        c={shown.e}
        notes={centerNotes(profile)}
        selected
        folded={false}
        accepts={centerAccepts(profile)}
      />
    );
  }
  return <SideCard key={shown.e.id} profile={profile} side={shown.side} k={shown.k} e={shown.e} />;
}

/**
 * On a phone, the area right under the drawing: the `palette` while nothing is selected, else
 * buttons that move between the elements and the selected element's card, open, with all its
 * settings. When the selection changes with the editor's top out of sight, such as from the
 * drawing or a palette element near the foot of the palette, it scrolls back into view.
 */
export function ElementEditor({
  profile,
  selected,
  palette,
}: {
  readonly profile: ProfileSides;
  readonly selected: number | undefined;
  readonly palette: ReactNode;
}): JSX.Element {
  const ref = useRevealed(selected);
  const shown = selectedElement(profile, selected);
  return (
    <div className="element-editor" ref={ref}>
      {shown === undefined ? (
        palette
      ) : (
        <>
          <ElementPicker profile={profile} selected={selected} />
          <SelectedCard profile={profile} shown={shown} />
        </>
      )}
    </div>
  );
}
