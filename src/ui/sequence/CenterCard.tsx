import type { JSX } from "react";
import { useState } from "react";
import type { ProfileElement } from "../../core/element";
import type { ElementType } from "../../core/elementType";
import { TYPE_INFO } from "../../core/elementType";
import { centerSpecs } from "../params/sliders";
import { CENTER_ID } from "../../core/sides";
import { CENTER_TYPES } from "../../core/elementType";
import type { CenterPatch } from "../../core/sides";
import { isCenterType } from "../../core/elementType";
import type { CenterSource } from "../../core/sides";
import { centerSource } from "../drag/dragSource";
import { leftTarget } from "../drag/leftTarget";
import { useDesigner } from "../state/designerContext";
import { useSelect } from "../state/designerContext";
import { MODIFIER_INFO } from "../../core/modifier";
import { ParamSlider } from "../params/ParamSlider";
import { classNames } from "../style/classNames";

function CenterHead({
  type,
  onSet,
}: {
  readonly type: ElementType;
  readonly onSet: (patch: CenterPatch) => void;
}): JSX.Element {
  return (
    <div className="head">
      <h3 className="title">
        <label htmlFor="center-type">Element</label>
      </h3>
      <select
        id="center-type"
        value={type}
        onChange={(ev) => {
          if (isCenterType(ev.target.value)) onSet({ type: ev.target.value });
        }}
      >
        {CENTER_TYPES.map((t) => (
          <option key={t} value={t}>
            {TYPE_INFO[t].label}
          </option>
        ))}
      </select>
    </div>
  );
}

/**
 * The element on the center line of a two-sided profile: its type, one of the
 * symmetric elements, and its sliders. A fillet of no width puts the sides back to back. A card
 * or palette element that `accepts` allows can be dropped on it to become the center element.
 */
export function CenterCard({
  c,
  selected,
  accepts,
}: {
  readonly c: ProfileElement;
  readonly selected: boolean;
  readonly accepts: (source: CenterSource) => boolean;
}): JSX.Element {
  const { dispatch, drag } = useDesigner();
  const select = useSelect(CENTER_ID);
  const [over, setOver] = useState(false);
  const dropping = (): CenterSource | undefined => {
    const d = drag.current();
    if (d === undefined) return undefined;
    const source = centerSource(d);
    return accepts(source) ? source : undefined;
  };
  const update = (patch: CenterPatch): void => {
    dispatch({ type: "updateCenter", patch });
  };
  const soft = TYPE_INFO[c.type].modifiers.includes("soft");
  return (
    <article
      className={classNames("card center", selected && "selected", over && "over")}
      aria-label={`Center ${TYPE_INFO[c.type].label}`}
      aria-current={selected ? "true" : undefined}
      onClick={select}
      onFocus={select}
      onDragOver={(ev) => {
        if (dropping() === undefined) return;
        ev.preventDefault();
        setOver(true);
      }}
      onDragLeave={(ev) => {
        if (leftTarget(ev)) setOver(false);
      }}
      onDrop={(ev) => {
        ev.preventDefault();
        const source = dropping();
        setOver(false);
        drag.end();
        if (source !== undefined) dispatch({ type: "center", source });
      }}
    >
      <CenterHead type={c.type} onSet={update} />
      <div className="body">
        {centerSpecs(c).map((s) => (
          <ParamSlider
            key={s.key}
            spec={s}
            id={`center-${s.key}`}
            stored={c[s.key]}
            onSet={update}
          />
        ))}
        {soft && (
          <div className="extras">
            <label>
              <input
                type="checkbox"
                checked={c.mod === "soft"}
                onChange={(ev) => {
                  update({ mod: ev.target.checked ? "soft" : undefined });
                }}
              />
              {MODIFIER_INFO.soft.label}
            </label>
          </div>
        )}
      </div>
    </article>
  );
}
