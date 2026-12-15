import type { JSX } from "react";
import { useState } from "react";
import type { Analysis } from "../../core/analysis";
import type { ProfileElement } from "../../core/element";
import type { Side } from "../../core/sides";
import type { DropZone } from "../drag/dropZone";
import { useDropZone } from "../drag/dropZone";
import { useDesigner } from "../state/designerContext";
import type { CardDrag } from "./ElementCard";
import { ElementCard } from "./ElementCard";
import { classNames } from "../style/classNames";

type Over = number | "end" | undefined;

interface ListDrag {
  readonly card: (k: number) => CardDrag;
  readonly endOver: boolean;
  readonly endZone: DropZone;
}

function useListDrag(side: Side, count: number): ListDrag {
  const { dispatch } = useDesigner();
  const [over, setOver] = useState<Over>(undefined);
  const [dragging, setDragging] = useState<number | undefined>(undefined);
  const zone = (at: number | "end"): DropZone => ({
    over: (): void => {
      setOver(at);
    },
    leave: (): void => {
      setOver(undefined);
    },
    drop: (d): void => {
      setOver(undefined);
      const index = at === "end" ? count : at;
      if (d.kind === "palette") {
        dispatch({ type: "insert", side, elementType: d.elementType, index });
      } else if (d.side === side) {
        dispatch({ type: "move", side, from: d.index, to: index });
      }
    },
  });
  return {
    card: (k) => ({
      over: over === k,
      dragging: dragging === k,
      source: { kind: "sequence", side, index: k },
      events: {
        onStart: (): void => {
          setDragging(k);
        },
        onEnd: (): void => {
          setDragging(undefined);
        },
      },
      zone: zone(k),
    }),
    endOver: over === "end",
    endZone: zone("end"),
  };
}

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
}: {
  readonly side: Side;
  readonly twoSided: boolean;
  readonly elements: ReadonlyArray<ProfileElement>;
  readonly analysis: Analysis;
  readonly selected: number | undefined;
  readonly collapsed: ReadonlySet<number>;
  readonly onToggle: (id: number) => void;
}): JSX.Element {
  const listDrag = useListDrag(side, elements.length);
  const endRef = useDropZone(listDrag.endZone);
  const { naming } = analysis;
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
          drag={listDrag.card(k)}
        />
      ))}
      <div
        className={classNames("drop-end", listDrag.endOver && "over")}
        data-drop="edge"
        ref={endRef}
      >
        {side === "left" ? "Board edge" : "Right board edge"} · drop here to add at the edge
      </div>
    </>
  );
}
