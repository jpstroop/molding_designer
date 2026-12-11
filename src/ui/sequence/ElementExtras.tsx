import type { JSX } from "react";
import type { ProfileElement } from "../../core/element";
import type { ElementPatch } from "../../core/element";
import { TYPE_INFO } from "../../core/elementType";
import { MODIFIER_INFO } from "../../core/modifier";
import { shapeModifier } from "../../core/modifier";

/**
 * An element's settings beyond its sliders: the modifier its type allows, an astragal's inner
 * fillet, and whether it is cited in the name. Nothing when its type has none of them.
 */
export function ElementExtras({
  e,
  onSet,
}: {
  readonly e: ProfileElement;
  readonly onSet: (patch: ElementPatch) => void;
}): JSX.Element | null {
  const { modifiers: mods, citable } = TYPE_INFO[e.type];
  if (mods.length === 0 && e.type !== "astragal" && !citable) return null;
  return (
    <div className="extras">
      {mods.length > 0 && (
        <label>
          Modifier
          <select
            value={e.mod ?? ""}
            onChange={(ev) => {
              const v = ev.target.value;
              const mod = shapeModifier(v);
              if (v === "" || mod !== undefined) onSet({ mod });
            }}
          >
            <option value="">none</option>
            {mods.map((m) => (
              <option key={m} value={m}>
                {MODIFIER_INFO[m].label}
              </option>
            ))}
          </select>
        </label>
      )}
      {e.type === "astragal" && (
        <label>
          <input
            type="checkbox"
            checked={e.innerFillet}
            onChange={(ev) => {
              onSet({ innerFillet: ev.target.checked });
            }}
          />
          Inner fillet
        </label>
      )}
      {citable && (
        <label>
          <input
            type="checkbox"
            checked={e.cite}
            onChange={(ev) => {
              onSet({ cite: ev.target.checked });
            }}
          />
          Cite in name
        </label>
      )}
    </div>
  );
}
