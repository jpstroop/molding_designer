import type { Dispatch } from "react";
import type { JSX } from "react";
import type { RefObject } from "react";
import { useState } from "react";
import type { Analysis } from "../../core/analysis";
import type { Element } from "../../core/element";
import type { DragSource } from "../drag";
import type { DesignerAction } from "../state/designer";
import { ElementCard } from "./ElementCard";

type Over = number | "end" | undefined;

/** One card per element, innermost first. */
export function SequencePanel({
  els,
  analysis,
  selected,
  checkOn,
  dispatch,
  drag,
}: {
  els: ReadonlyArray<Element>;
  analysis: Analysis;
  selected: number | undefined;
  checkOn: boolean;
  dispatch: Dispatch<DesignerAction>;
  drag: RefObject<DragSource | undefined>;
}): JSX.Element {
  const [over, setOver] = useState<Over>(undefined);
  const [dragging, setDragging] = useState<number | undefined>(undefined);
  const [collapsed, setCollapsed] = useState<ReadonlySet<number>>(new Set());
  const allCollapsed = els.length > 0 && els.every((e) => collapsed.has(e.id));
  const toggle = (id: number): void => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  };
  const { naming, cut } = analysis;

  const reset = (): void => {
    drag.current = undefined;
    setOver(undefined);
    setDragging(undefined);
  };
  const dropAt = (index: number): void => {
    const d = drag.current;
    reset();
    if (d === undefined) return;
    if (d.kind === "palette") dispatch({ type: "insert", elementType: d.elementType, index });
    else dispatch({ type: "move", from: d.index, to: index });
  };

  return (
    <section className="panel sequence" aria-label="Sequence">
      <div className="sequence-bar">
        <h2 className="heading">Sequence · innermost first</h2>
        {els.length > 0 && (
          <button
            type="button"
            className="button"
            onClick={() => {
              setCollapsed(allCollapsed ? new Set() : new Set(els.map((e) => e.id)));
            }}
          >
            {allCollapsed ? "Expand all" : "Collapse all"}
          </button>
        )}
      </div>
      {els.length === 0 && <p className="empty">Empty. Add an element from the palette.</p>}
      {els.map((e, k) => (
        <ElementCard
          key={e.id}
          e={e}
          k={k}
          count={els.length}
          label={naming.labels[k] ?? ""}
          code={naming.codes[k] ?? ""}
          naming={naming.notes[k] ?? []}
          cut={checkOn ? cut.elements[k] : undefined}
          selected={e.id === selected}
          collapsed={collapsed.has(e.id)}
          onToggle={() => {
            toggle(e.id);
          }}
          dragState={{ over: over === k, dragging: dragging === k }}
          dispatch={dispatch}
          onDragStart={() => {
            drag.current = { kind: "sequence", index: k };
            setDragging(k);
          }}
          onDragOver={() => {
            if (over !== k) setOver(k);
          }}
          onDrop={() => {
            dropAt(k);
          }}
          onDragEnd={reset}
        />
      ))}
      <div
        className={over === "end" ? "drop-end over" : "drop-end"}
        onDragOver={(ev) => {
          ev.preventDefault();
          if (over !== "end") setOver("end");
        }}
        onDrop={(ev) => {
          ev.preventDefault();
          dropAt(els.length);
        }}
      >
        Board edge · drop here to add at the edge
      </div>
    </section>
  );
}
