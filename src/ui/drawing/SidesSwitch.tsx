import type { Dispatch } from "react";
import type { JSX } from "react";
import type { RightSide } from "../../core/sides";
import type { SidesMode } from "../../core/sides";
import { sidesMode } from "../../core/sides";
import type { DesignerAction } from "../state/designer";
import { classNames } from "../style/classNames";

const MODES: ReadonlyArray<{
  readonly mode: SidesMode;
  readonly label: string;
  readonly title: string;
}> = [
  { mode: "one", label: "One-sided", title: "A profile on the left edge of the board" },
  {
    mode: "mirror",
    label: "Mirrored",
    title: "The right side is the left side's mirror image, edited through the left",
  },
  {
    mode: "two",
    label: "Two-sided",
    title: "The right side has elements of its own, starting from a copy of the left",
  },
];

/**
 * A switch, in the drawing's heading, between a one-sided profile, a mirrored one and one with a
 * right side of its own.
 */
export function SidesSwitch({
  right,
  dispatch,
}: {
  right: RightSide;
  dispatch: Dispatch<DesignerAction>;
}): JSX.Element {
  const current = sidesMode(right);
  return (
    <div className="segmented" role="radiogroup" aria-label="Sides">
      {MODES.map((m) => (
        <button
          key={m.mode}
          type="button"
          role="radio"
          aria-checked={m.mode === current}
          className={classNames("segment", m.mode === current && "on")}
          title={m.title}
          onClick={() => {
            dispatch({ type: "sides", mode: m.mode });
          }}
        >
          {m.label}
        </button>
      ))}
    </div>
  );
}
