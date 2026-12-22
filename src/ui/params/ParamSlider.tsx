import type { JSX } from "react";
import type { ParamKey } from "../../core/document/paramFields";
import { useDesigner } from "../state/designerContext";
import type { ParamSpec } from "./sliders";
import { sliderText } from "./sliderValue";
import { sliderValue } from "./sliderValue";
import { storedValue } from "./sliderValue";
import { valuesBetween } from "./sliderValue";
import { classNames } from "../style/classNames";

/** The change one slider makes: its field's new stored value. */
export type ParamPatch = Partial<Readonly<Record<ParamKey, number>>>;

/**
 * One labelled slider with its readout. Pressing it starts a new undo step; moving it gives
 * `onSet` the field's new stored value and the ones passed on the way to it. While the board face has
 * `stopped` it, it is marked and its readout says so.
 */
export function ParamSlider({
  spec,
  id,
  stored,
  stopped = false,
  onSet,
}: {
  readonly spec: ParamSpec;
  readonly id: string;
  readonly stored: number;
  readonly stopped?: boolean;
  readonly onSet: (patch: ParamPatch, through: ReadonlyArray<ParamPatch>) => void;
}): JSX.Element {
  const { dispatch } = useDesigner();
  const value = sliderValue(spec, stored);
  return (
    <div className={classNames("param", stopped && "stopped")}>
      <label htmlFor={id}>{spec.label}</label>
      <input
        id={id}
        type="range"
        min={spec.min}
        max={spec.max}
        step={spec.step}
        value={value}
        onPointerDown={() => {
          dispatch({ type: "checkpoint" });
        }}
        onChange={(ev) => {
          const next = storedValue(spec, Number(ev.target.value));
          onSet(
            { [spec.key]: next },
            valuesBetween(spec.step, stored, next).map((v) => ({ [spec.key]: v })),
          );
        }}
      />
      <output htmlFor={id}>
        {sliderText(spec, value)}
        {stopped && <span className="stop"> at the face</span>}
      </output>
    </div>
  );
}
