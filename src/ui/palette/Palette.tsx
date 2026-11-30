import type { JSX } from "react";
import type { RefObject } from "react";
import { useState } from "react";
import type { ElementType } from "../../core/element";
import { ELEMENT_TYPES } from "../../core/element";
import { TYPE_INFO } from "../../core/element";
import type { DragSource } from "../drag";
import { ICON_HEIGHT } from "./icon";
import { ICON_WIDTH } from "./icon";
import { iconPath } from "./icon";

const ICONS: ReadonlyMap<ElementType, string> = new Map(ELEMENT_TYPES.map((t) => [t, iconPath(t)]));

/** The thirteen elements: click to add after the selection, or drag onto the profile or list. */
export function Palette({
  onAdd,
  onSeed,
  onClear,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  drag,
}: {
  onAdd: (type: ElementType) => void;
  onSeed: (code: string) => void;
  onClear: () => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  drag: RefObject<DragSource | undefined>;
}): JSX.Element {
  const [code, setCode] = useState("");
  return (
    <section className="panel palette" aria-label="Elements">
      <h2 className="heading">Elements</h2>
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
              drag.current = { kind: "palette", elementType: type };
            }}
            onDragEnd={() => {
              drag.current = undefined;
            }}
          >
            <svg
              width="40"
              height="24"
              viewBox={`0 0 ${ICON_WIDTH} ${ICON_HEIGHT}`}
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
      <div className="spacer" />
      <form
        className="seed"
        onSubmit={(ev) => {
          ev.preventDefault();
          onSeed(code);
        }}
      >
        <label>
          Start from a code
          <input
            name="code"
            type="text"
            placeholder="QOB"
            autoComplete="off"
            spellCheck={false}
            value={code}
            onChange={(ev) => {
              setCode(ev.target.value);
            }}
          />
        </label>
        <button type="submit" className="button">
          Start
        </button>
      </form>
      <button
        type="button"
        className="button"
        disabled={!canUndo}
        title="Undo (⌘Z or Ctrl+Z)"
        onClick={onUndo}
      >
        Undo
      </button>
      <button
        type="button"
        className="button"
        disabled={!canRedo}
        title="Redo (⇧⌘Z or Ctrl+Y)"
        onClick={onRedo}
      >
        Redo
      </button>
      <button type="button" className="button" onClick={onClear}>
        Clear
      </button>
    </section>
  );
}
