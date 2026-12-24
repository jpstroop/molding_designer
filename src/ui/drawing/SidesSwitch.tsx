import type { JSX } from "react";
import { Segmented } from "dtaw-common";
import type { Segment } from "dtaw-common";
import type { RightSide } from "../../core/sides";
import type { SidesMode } from "../../core/sides";
import { sidesMode } from "../../core/sides";
import { useDesigner } from "../state/designerContext";

const MODES: ReadonlyArray<Segment<SidesMode>> = [
  { value: "one", label: "One-sided", title: "A profile on the left edge of the board" },
  {
    value: "mirror",
    label: "Mirrored",
    title: "The right side is the left side's mirror image, edited through the left",
  },
  {
    value: "two",
    label: "Two-sided",
    title: "The right side has elements of its own, starting from a copy of the left",
  },
];

/**
 * A switch, in the drawing's heading, between a one-sided profile, a mirrored one and one with a
 * right side of its own.
 */
export function SidesSwitch({ right }: { readonly right: RightSide }): JSX.Element {
  const { dispatch } = useDesigner();
  return (
    <Segmented
      label="Sides"
      choices={MODES}
      value={sidesMode(right)}
      onChange={({ value }) => {
        dispatch({ type: "sides", mode: value });
      }}
    />
  );
}
