import type { JSX } from "react";
import { useState } from "react";
import type { ElementType } from "../../core/elementType";
import { ELEMENT_TYPES } from "../../core/elementType";
import { TYPE_INFO } from "../../core/elementType";
import { useDragSource } from "../drag/useDragSource";
import { useCoarsePointer } from "../events/useCoarsePointer";
import { Icon } from "../icons/Icon";
import { classNames } from "../style/classNames";
import { ICON_LAYOUT } from "./icon";
import { iconPath } from "./icon";

const ICONS: ReadonlyMap<ElementType, string> = new Map(ELEMENT_TYPES.map((t) => [t, iconPath(t)]));

/**
 * One palette element: click it to add it, or drag it, by holding it first with a finger. It is
 * lifted from the moment it is picked up, when pressed or once a finger has held it, until let go.
 */
function PaletteTile({
  type,
  onAdd,
}: {
  readonly type: ElementType;
  readonly onAdd: (type: ElementType) => void;
}): JSX.Element {
  const info = TYPE_INFO[type];
  const [lifted, setLifted] = useState(false);
  const lift = (): void => {
    setLifted(true);
  };
  const drag = useDragSource({ kind: "palette", elementType: type }, "tile", {
    onPickUp: lift,
    onStart: lift,
    onEnd: () => {
      setLifted(false);
    },
  });
  return (
    <button
      type="button"
      className={classNames("palette-item", lifted && "lifted")}
      title={`Add a ${info.name} (${info.code}) after the selected element`}
      onPointerDown={drag.onPointerDown}
      onClick={(ev) => {
        if (!drag.dragged(ev)) onAdd(type);
      }}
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
}

/**
 * The thirteen elements: click to add after the selection, or drag onto the profile or list; for
 * a `coarse` pointer, tap to add, or hold and drag.
 */
export function Palette({ onAdd }: { readonly onAdd: (type: ElementType) => void }): JSX.Element {
  const coarse = useCoarsePointer();
  return (
    <section className="dtaw-panel palette" aria-label="Elements">
      <h2 className="dtaw-heading">
        Elements{" "}
        <span className="aside">
          · {coarse ? "tap" : "click"} to add after the selected element, or{" "}
          {coarse ? "hold and drag" : "drag"} onto the profile or the sequence
        </span>
      </h2>
      <div className="palette-grid">
        {ELEMENT_TYPES.map((type) => (
          <PaletteTile key={type} type={type} onAdd={onAdd} />
        ))}
      </div>
    </section>
  );
}
