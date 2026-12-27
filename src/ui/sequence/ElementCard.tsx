import type { JSX } from "react";
import { useState } from "react";
import type { Analysis } from "../../core/analysis";
import type { ProfileElement } from "../../core/element";
import type { ElementPatch } from "../../core/element";
import type { Adjustment } from "../../core/faceLimit";
import type { Side } from "../../core/sides";
import type { NamingNote } from "../../core/naming/notes";
import { paramSpecs } from "../params/sliders";
import { useDesigner } from "../state/designerContext";
import { stoppedFields } from "../state/faceStop";
import { useSelect } from "../state/designerContext";
import { cardBrief } from "../params/cardBrief";
import { ParamSlider } from "../params/ParamSlider";
import { withSizesInRange } from "../params/sweepRange";
import type { DragSource } from "../drag/dragSource";
import type { DropZone } from "../drag/dropZone";
import { useDropZone } from "../drag/dropZone";
import type { DragSourceEvents } from "../drag/useDragSource";
import { classNames } from "../style/classNames";
import { CardActions } from "./CardActions";
import { CardHead } from "./CardHead";
import { cardNumber } from "./CardHead";
import { ElementExtras } from "./ElementExtras";
import { loudNotes } from "./NoteList";
import { NoteCount } from "./NoteList";
import { NoteList } from "./NoteList";

/**
 * A card's part in a drag over the list: whether a drag is over it or it is the card dragged, what
 * its grip drags and tells the list, and what it does as a drop zone.
 */
export interface CardDrag {
  readonly over: boolean;
  readonly dragging: boolean;
  readonly source: DragSource;
  readonly events: DragSourceEvents;
  readonly zone: DropZone;
}

/** A collapsed card's one line: the element's sizes and how many notes need attention. */
function Brief({
  e,
  innermost,
  loud,
}: {
  readonly e: ProfileElement;
  readonly innermost: boolean;
  readonly loud: ReadonlyArray<NamingNote>;
}): JSX.Element {
  return (
    <p className="brief">
      <span className="brief-sizes">{cardBrief(e, { innermost })}</span>
      <NoteCount loud={loud} />
    </p>
  );
}

/** What an {@link ElementCard} shows and how it joins in a drag over the list. */
export interface ElementCardProps {
  readonly e: ProfileElement;
  readonly side: Side;
  readonly twoSided: boolean;
  readonly k: number;
  readonly count: number;
  readonly label: string;
  readonly code: string;
  readonly notes: ReadonlyArray<NamingNote>;
  readonly selected: boolean;
  readonly collapsed: boolean;
  /**
   * Shows or hides the card's settings; with none, the card stays collapsed or expanded. A card that
   * stays collapsed is for reordering: one row with no buttons, which the selected element's card
   * has.
   */
  readonly onToggle: (() => void) | undefined;
  readonly drag: CardDrag;
}

/** What a card shows of an element's naming: its label, code and notes. */
export type CardNaming = Pick<ElementCardProps, "label" | "code" | "notes">;

/** The naming of element `k` of a side that `analysis` is of, empty while the analysis is behind. */
export function cardNaming({ naming }: Analysis, k: number): CardNaming {
  return {
    label: naming.labels[k] ?? "",
    code: naming.codes[k] ?? "",
    notes: naming.notes[k] ?? [],
  };
}

/**
 * An expanded card's settings: its notes, sliders and extra settings. A slider gives `onAdjust` its
 * changes, anything else `onSet`.
 */
function CardBody({
  e,
  id,
  innermost,
  notes,
  onSet,
  onAdjust,
}: {
  readonly e: ProfileElement;
  readonly id: string;
  readonly innermost: boolean;
  readonly notes: ReadonlyArray<NamingNote>;
  readonly onSet: (patch: ElementPatch) => void;
  readonly onAdjust: (adjustment: Adjustment) => void;
}): JSX.Element {
  const stopped = stoppedFields(useDesigner().faceStop, e.id);
  return (
    <div className="body" id={id}>
      {notes.length > 0 && <NoteList notes={notes} onFix={onSet} />}
      {paramSpecs(e, { innermost }).map((s) => (
        <ParamSlider
          key={s.key}
          spec={s}
          id={`p${e.id}${s.key}`}
          stored={e[s.key]}
          stopped={stopped.includes(s.key)}
          onSet={(patch, through) => {
            onAdjust(withSizesInRange(e, { patch, through }));
          }}
        />
      ))}
      <ElementExtras e={e} onSet={onSet} />
    </div>
  );
}

/**
 * One element of the sequence: its notes, sliders and modifiers. Warnings and
 * notes with a fix show in the card; other naming notes sit behind an ⓘ beside the title, shown on
 * hover or when it is clicked. The innermost element's step reads as a depth below the board
 * face, or on a two-sided profile as raised or dropped from the center element.
 */
export function ElementCard({
  e,
  side,
  twoSided,
  k,
  count,
  label,
  code,
  notes,
  selected,
  collapsed,
  onToggle,
  drag,
}: ElementCardProps): JSX.Element {
  const { dispatch } = useDesigner();
  const select = useSelect(e.id);
  const dropRef = useDropZone(drag.zone);
  const update = (patch: ElementPatch): void => {
    dispatch({ type: "update", id: e.id, patch });
  };
  const adjust = (adjustment: Adjustment): void => {
    dispatch({ type: "adjust", id: e.id, ...adjustment });
  };
  const faceBound = k === 0 && !twoSided;
  const [quietOpen, setQuietOpen] = useState(false);
  const loud = loudNotes(notes);
  const quiet = notes.filter((n) => !loud.includes(n));
  const listed = quietOpen ? [...loud, ...quiet] : loud;
  const bodyId = `card-body-${e.id}`;
  const folded = collapsed && onToggle === undefined;

  return (
    <article
      className={classNames(
        "card",
        folded && "folded",
        selected && "selected",
        drag.over && "over",
        drag.dragging && "dragging",
      )}
      aria-label={`${cardNumber(k)} ${label} ${code}`}
      aria-current={selected ? "true" : undefined}
      onClick={select}
      onFocus={select}
      data-drop="card"
      ref={dropRef}
    >
      <CardHead
        k={k}
        label={label}
        code={code}
        bodyId={bodyId}
        collapsed={collapsed}
        onToggle={onToggle}
        source={drag.source}
        drag={drag.events}
        quiet={quiet}
        quietOpen={quietOpen}
        onQuiet={() => {
          setQuietOpen(!quietOpen);
        }}
      />
      {!folded && <CardActions id={e.id} side={side} k={k} count={count} />}
      {collapsed ? (
        <Brief e={e} innermost={faceBound} loud={loud} />
      ) : (
        <CardBody
          e={e}
          id={bodyId}
          innermost={faceBound}
          notes={listed}
          onSet={update}
          onAdjust={adjust}
        />
      )}
    </article>
  );
}
