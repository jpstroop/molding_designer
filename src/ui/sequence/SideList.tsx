import type { Dispatch } from "react";
import type { JSX } from "react";
import type { RefObject } from "react";
import { useState } from "react";
import type { Analysis } from "../../core/analysis";
import type { ProfileElement } from "../../core/element";
import type { Side } from "../../core/sides";
import type { DragSource } from "../drag/dragSource";
import type { DesignerAction } from "../state/designer";
import { ElementCard } from "./ElementCard";
import { classNames } from "../style/classNames";

type Over = number | "end" | undefined;

/**
 * One side's cards, innermost first, with a drop zone at the board edge. Cards and
 * palette elements dropped here go to this side; a card from the other side is ignored. A card or
 * the drop zone is outlined while a drag is over it, until the drag leaves it.
 */
export function SideList({
  side,
  twoSided,
  elements,
  analysis,
  selected,
  collapsed,
  onToggle,
  dispatch,
  drag,
}: {
  side: Side;
  twoSided: boolean;
  elements: ReadonlyArray<ProfileElement>;
  analysis: Analysis;
  selected: number | undefined;
  collapsed: ReadonlySet<number>;
  onToggle: (id: number) => void;
  dispatch: Dispatch<DesignerAction>;
  drag: RefObject<DragSource | undefined>;
}): JSX.Element {
  const [over, setOver] = useState<Over>(undefined);
  const [dragging, setDragging] = useState<number | undefined>(undefined);
  const { naming } = analysis;

  const reset = (): void => {
    drag.current = undefined;
    setOver(undefined);
    setDragging(undefined);
  };
  const leave = (from: Over): void => {
    setOver((o) => (o === from ? undefined : o));
  };
  const dropAt = (index: number): void => {
    const d = drag.current;
    reset();
    if (d === undefined) return;
    if (d.kind === "palette") {
      dispatch({ type: "insert", side, elementType: d.elementType, index });
    } else if (d.side === side) {
      dispatch({ type: "move", side, from: d.index, to: index });
    }
  };

  return (
    <>
      {elements.map((e, k) => (
        <ElementCard
          key={e.id}
          e={e}
          side={side}
          twoSided={twoSided}
          k={k}
          count={elements.length}
          label={naming.labels[k] ?? ""}
          code={naming.codes[k] ?? ""}
          notes={naming.notes[k] ?? []}
          selected={e.id === selected}
          collapsed={collapsed.has(e.id)}
          onToggle={() => {
            onToggle(e.id);
          }}
          dragState={{ over: over === k, dragging: dragging === k }}
          dispatch={dispatch}
          onDragStart={() => {
            drag.current = { kind: "sequence", side, index: k };
            setDragging(k);
          }}
          onDragOver={() => {
            if (over !== k) setOver(k);
          }}
          onDragLeave={() => {
            leave(k);
          }}
          onDrop={() => {
            dropAt(k);
          }}
          onDragEnd={reset}
        />
      ))}
      <div
        className={classNames("drop-end", over === "end" && "over")}
        onDragOver={(ev) => {
          ev.preventDefault();
          if (over !== "end") setOver("end");
        }}
        onDragLeave={() => {
          leave("end");
        }}
        onDrop={(ev) => {
          ev.preventDefault();
          dropAt(elements.length);
        }}
      >
        {side === "left" ? "Board edge" : "Right board edge"} · drop here to add at the edge
      </div>
    </>
  );
}
