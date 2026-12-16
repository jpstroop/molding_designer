import type { JSX } from "react";
import type { RefObject } from "react";
import { useEffect } from "react";
import { useRef } from "react";
import type { Analysis } from "../../core/analysis";
import type { ProfileElement } from "../../core/element";
import { TYPE_INFO } from "../../core/elementType";
import { CENTER_ID } from "../../core/sides";
import { isTwoSided } from "../../core/sides";
import { useDesigner } from "../state/designerContext";
import type { ProfileSides } from "../state/profileDescription";
import { describeProfile } from "../state/profileDescription";
import { cardNumber } from "./CardHead";
import { cardNaming } from "./ElementCard";

/** A button that selects an element: its id, the text it shows and its tooltip. */
interface Choice {
  readonly id: number;
  readonly text: string;
  readonly title: string;
}

function sideChoices(
  elements: ReadonlyArray<ProfileElement>,
  analysis: Analysis,
): ReadonlyArray<Choice> {
  return elements.map((e, k) => {
    const { label, code } = cardNaming(analysis, k);
    return { id: e.id, text: `${cardNumber(k)} ${code}`, title: `${label} ${code}` };
  });
}

function ChoiceButtons({
  choices,
  selected,
}: {
  readonly choices: ReadonlyArray<Choice>;
  readonly selected: number | undefined;
}): JSX.Element {
  const { dispatch } = useDesigner();
  return (
    <>
      {choices.map((p) => (
        <button
          key={p.id}
          type="button"
          className="dtaw-button"
          aria-pressed={p.id === selected}
          title={p.title}
          onClick={() => {
            dispatch({ type: "select", id: p.id });
          }}
        >
          {p.text}
        </button>
      ))}
    </>
  );
}

function SideChoices({
  id,
  name,
  choices,
  selected,
}: {
  readonly id: string;
  readonly name: string;
  readonly choices: ReadonlyArray<Choice>;
  readonly selected: number | undefined;
}): JSX.Element {
  return (
    <div className="choices" role="group" aria-labelledby={id}>
      <span className="pick-side" id={id}>
        {name}
      </span>
      <ChoiceButtons choices={choices} selected={selected} />
    </div>
  );
}

/** A ref for a strip of buttons that scrolls it across to keep the pressed one in view. */
function usePressedInView(selected: number | undefined): RefObject<HTMLDivElement | null> {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const strip = ref.current;
    const pressed = strip?.querySelector('[aria-pressed="true"]');
    if (strip === null || !(pressed instanceof HTMLElement)) return;
    const room = strip.getBoundingClientRect();
    const button = pressed.getBoundingClientRect();
    if (button.left < room.left) strip.scrollLeft -= room.left - button.left;
    else if (button.right > room.right) strip.scrollLeft += button.right - room.right;
  }, [selected]);
  return ref;
}

/**
 * A row of buttons that move between a profile's elements, each with its number and code, such as
 * 01 F, and Done, which clears the selection. A two-sided profile's buttons are grouped by side,
 * with the center element's, ℄ and its code, between them; a mirrored right side has none. The
 * element buttons scroll across when they don't fit, keeping the selected element's in view.
 */
export function ElementPicker({
  profile,
  selected,
}: {
  readonly profile: ProfileSides;
  readonly selected: number | undefined;
}): JSX.Element {
  const { dispatch } = useDesigner();
  const { left, right } = profile;
  const { analysis, rightAnalysis } = describeProfile(profile);
  const leftChoices = sideChoices(left, analysis);
  const { label, code } = TYPE_INFO[right.center.type];
  const center: Choice = { id: CENTER_ID, text: `℄ ${code}`, title: `Center ${label}` };
  const strip = usePressedInView(selected);
  return (
    <div className="element-picker">
      <div className="strip" ref={strip}>
        {isTwoSided(right) ? (
          <>
            <SideChoices id="pick-left" name="Left" choices={leftChoices} selected={selected} />
            <div className="choices">
              <ChoiceButtons choices={[center]} selected={selected} />
            </div>
            {!right.mirror && (
              <SideChoices
                id="pick-right"
                name="Right"
                choices={sideChoices(right.elements, rightAnalysis)}
                selected={selected}
              />
            )}
          </>
        ) : (
          <div className="choices">
            <ChoiceButtons choices={leftChoices} selected={selected} />
          </div>
        )}
      </div>
      <button
        type="button"
        className="dtaw-button done"
        onClick={() => {
          dispatch({ type: "deselect" });
        }}
      >
        Done
      </button>
    </div>
  );
}
