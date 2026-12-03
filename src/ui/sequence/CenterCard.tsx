import type { Dispatch } from "react";
import type { JSX } from "react";
import type { RefObject } from "react";
import { useState } from "react";
import type { Element } from "../../core/element";
import type { ElementPatch } from "../../core/element";
import type { ElementType } from "../../core/element";
import { TYPE_INFO } from "../../core/element";
import { allowedModifiers } from "../../core/element";
import { centerSpecs } from "../../core/params";
import { CENTER_ID } from "../../core/sides";
import { CENTER_TYPES } from "../../core/sides";
import type { CenterSource } from "../../core/sides";
import type { DragSource } from "../drag";
import { centerSource } from "../drag";
import type { DesignerAction } from "../state/designer";
import { MODIFIER_LABELS } from "./modifierLabels";
import { sliderText } from "./sliderValue";
import { sliderValue } from "./sliderValue";
import { storedValue } from "./sliderValue";

function isCenterType(v: string): v is ElementType {
  return (CENTER_TYPES as ReadonlyArray<string>).includes(v);
}

/**
 * The element on the center line of a two-sided profile: its type, one of the
 * symmetric elements, and its sliders. A fillet of no width puts the sides back to back. A card
 * or palette element that `accepts` allows can be dropped on it to become the center element.
 */
export function CenterCard({
  c,
  selected,
  dispatch,
  drag,
  accepts,
}: {
  c: Element;
  selected: boolean;
  dispatch: Dispatch<DesignerAction>;
  drag: RefObject<DragSource | undefined>;
  accepts: (source: CenterSource) => boolean;
}): JSX.Element {
  const [over, setOver] = useState(false);
  const dropping = (): CenterSource | undefined => {
    const d = drag.current;
    if (d === undefined) return undefined;
    const source = centerSource(d);
    return accepts(source) ? source : undefined;
  };
  const update = (patch: ElementPatch): void => {
    dispatch({ type: "update", id: CENTER_ID, patch });
  };
  const soft = allowedModifiers(c.type).includes("soft");
  return (
    <article
      className={`card center${selected ? " selected" : ""}${over ? " over" : ""}`}
      aria-label={`Center ${TYPE_INFO[c.type].label}`}
      aria-current={selected ? "true" : undefined}
      onClick={() => {
        dispatch({ type: "select", id: CENTER_ID });
      }}
      onFocus={() => {
        dispatch({ type: "select", id: CENTER_ID });
      }}
      onDragOver={(ev) => {
        if (dropping() === undefined) return;
        ev.preventDefault();
        setOver(true);
      }}
      onDragLeave={(ev) => {
        if (ev.relatedTarget instanceof Node && ev.currentTarget.contains(ev.relatedTarget)) return;
        setOver(false);
      }}
      onDrop={(ev) => {
        ev.preventDefault();
        const source = dropping();
        setOver(false);
        drag.current = undefined;
        if (source !== undefined) dispatch({ type: "center", source });
      }}
    >
      <div className="head">
        <h3 className="title">
          <label htmlFor="center-type">Element</label>
        </h3>
        <select
          id="center-type"
          value={c.type}
          onChange={(ev) => {
            if (isCenterType(ev.target.value)) update({ type: ev.target.value });
          }}
        >
          {CENTER_TYPES.map((t) => (
            <option key={t} value={t}>
              {TYPE_INFO[t].label}
            </option>
          ))}
        </select>
      </div>
      <div className="body">
        {centerSpecs(c).map((s) => {
          const value = sliderValue(s, c[s.key]);
          const id = `center-${s.key}`;
          return (
            <div key={s.key} className="param">
              <label htmlFor={id}>{s.label}</label>
              <input
                id={id}
                type="range"
                min={s.min}
                max={s.max}
                step={s.step}
                value={value}
                onPointerDown={() => {
                  dispatch({ type: "checkpoint" });
                }}
                onChange={(ev) => {
                  update({ [s.key]: storedValue(s, Number(ev.target.value)) });
                }}
              />
              <output htmlFor={id}>{sliderText(s, value)}</output>
            </div>
          );
        })}
        {soft && (
          <div className="extras">
            <label>
              <input
                type="checkbox"
                checked={c.mod === "soft"}
                onChange={(ev) => {
                  update({ mod: ev.target.checked ? "soft" : "" });
                }}
              />
              {MODIFIER_LABELS.soft}
            </label>
          </div>
        )}
      </div>
    </article>
  );
}
