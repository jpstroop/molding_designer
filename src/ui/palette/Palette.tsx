import type { JSX } from "react";
import type { ElementType } from "../../core/elementType";
import { ELEMENT_TYPES } from "../../core/elementType";
import { TYPE_INFO } from "../../core/elementType";
import { useDesigner } from "../state/designerContext";
import { Icon } from "../icons/Icon";
import { ICON_LAYOUT } from "./icon";
import { iconPath } from "./icon";

const ICONS: ReadonlyMap<ElementType, string> = new Map(ELEMENT_TYPES.map((t) => [t, iconPath(t)]));

/** The thirteen elements: click to add after the selection, or drag onto the profile or list. */
export function Palette({ onAdd }: { readonly onAdd: (type: ElementType) => void }): JSX.Element {
  const { drag } = useDesigner();
  return (
    <section className="dtaw-panel palette" aria-label="Elements">
      <h2 className="dtaw-heading">
        Elements{" "}
        <span className="aside">
          · click to add after the selected element, or drag onto the profile or the sequence
        </span>
      </h2>
      <div className="palette-grid">
        {ELEMENT_TYPES.map((type) => {
          const info = TYPE_INFO[type];
          return (
            <button
              key={type}
              type="button"
              className="palette-item"
              draggable
              title={`Add a ${info.name} (${info.code}) after the selected element`}
              onClick={() => {
                onAdd(type);
              }}
              onDragStart={(ev) => {
                ev.dataTransfer.setData("text/plain", `palette:${type}`);
                ev.dataTransfer.effectAllowed = "copy";
                drag.begin({ kind: "palette", elementType: type });
              }}
              onDragEnd={drag.end}
            >
              <Icon name="grip" />
              <svg
                width={ICON_LAYOUT.shownWidth}
                height={ICON_LAYOUT.shownHeight}
                viewBox={`0 0 ${ICON_LAYOUT.width} ${ICON_LAYOUT.height}`}
                aria-hidden="true"
              >
                <path className="icon" d={ICONS.get(type)} />
              </svg>
              <span>
                {info.label} <span className="code">{info.code}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
