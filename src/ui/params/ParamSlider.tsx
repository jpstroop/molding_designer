import type { JSX } from "react";
import type { ParamKey } from "../../core/document/paramFields";
import { useDesigner } from "../state/designerContext";
import type { ParamSpec } from "./sliders";
import { sliderText } from "./sliderValue";
import { sliderValue } from "./sliderValue";
import { storedValue } from "./sliderValue";

/** The change one slider makes: its field's new stored value. */
export type ParamPatch = Partial<Readonly<Record<ParamKey, number>>>;

/**
 * One labelled slider with its readout. Pressing it starts a new undo step; moving it gives
 * `onSet` the field's new stored value.
 */
export function ParamSlider({
  spec,
  id,
  stored,
  onSet,
}: {
  readonly spec: ParamSpec;
  readonly id: string;
  readonly stored: number;
  readonly onSet: (patch: ParamPatch) => void;
}): JSX.Element {
  const { dispatch } = useDesigner();
  const value = sliderValue(spec, stored);
  return (
    <div className="param">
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
          onSet({ [spec.key]: storedValue(spec, Number(ev.target.value)) });
        }}
      />
      <output htmlFor={id}>{sliderText(spec, value)}</output>
    </div>
  );
}
