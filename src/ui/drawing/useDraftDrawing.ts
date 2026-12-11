import type { DragEvent } from "react";
import type { PointerEvent } from "react";
import { useMemo } from "react";
import { useState } from "react";
import type { BoardLayout } from "../../core/geometry/board";
import { useDesigner } from "../state/designerContext";
import type { ProfileSides } from "../state/profileDescription";
import { describeProfile } from "../state/profileDescription";
import type { Draft } from "./draft";
import { draftAction } from "./draft";
import { preview } from "./draft";
import { sameDraft } from "./draft";
import type { Drawn } from "./drawnElements";
import { drawnElements } from "./drawnElements";
import type { DropTarget } from "./dropTarget";
import { dropTarget } from "./dropTarget";
import type { Viewport } from "./viewport";
import { inchesAt } from "./viewport";
import { viewport } from "./viewport";

/** A drawing event on the profile's drawing. */
type CanvasEvent = PointerEvent<SVGSVGElement> | DragEvent<SVGSVGElement>;

/** The profile as drawn while an element may be moved or dropped, and the drawing's drop handlers. */
export interface DraftDrawing {
  /** Where a moved or dropped element would go, shown but not yet applied. */
  readonly draft: Draft | undefined;
  /** The board as the profile builds it, with nothing moved, and where moves would go on it. */
  readonly committed: BoardLayout;
  readonly target: DropTarget;
  /** The profile shown, with the draft applied, its board, view, elements and selection. */
  readonly shown: ProfileSides;
  readonly board: BoardLayout;
  readonly view: Viewport;
  readonly drawn: ReadonlyArray<Drawn>;
  readonly selected: number | undefined;
  /** Where an event is across the drawing, in inches. */
  readonly xAt: (ev: CanvasEvent) => number;
  readonly show: (d: Draft) => void;
  readonly clear: () => void;
  readonly onDragOver: (ev: DragEvent<SVGSVGElement>) => void;
  readonly onDrop: (ev: DragEvent<SVGSVGElement>) => void;
}

/**
 * The drawing of `profile` at `ppi` pixels an inch, with `selected` selected, showing the profile
 * rebuilt with a moved or dropped element in place until it is let go. A palette element or card
 * dragged over the drawing is shown where it would go and placed there when dropped.
 */
export function useDraftDrawing(
  profile: ProfileSides,
  selected: number | undefined,
  ppi: number,
): DraftDrawing {
  const { dispatch, drag } = useDesigner();
  const [draft, setDraft] = useState<Draft | undefined>(undefined);
  const committed = describeProfile(profile).board;
  const target = useMemo(() => dropTarget(committed, profile, ppi), [committed, profile, ppi]);
  const draftPreview = useMemo(() => preview(profile, draft), [profile, draft]);
  const shown = draftPreview?.profile ?? profile;
  const { board } = describeProfile(shown);
  const view = useMemo(() => viewport(board, ppi), [board, ppi]);
  const drawn = useMemo(() => drawnElements(shown, view.frame), [shown, view]);
  const xAt = (ev: CanvasEvent): number =>
    inchesAt(view, ev.clientX - ev.currentTarget.getBoundingClientRect().left);
  const show = (d: Draft): void => {
    if (!sameDraft(draft, d)) setDraft(d);
  };
  const clear = (): void => {
    setDraft(undefined);
  };
  return {
    draft,
    committed,
    target,
    shown,
    board,
    view,
    drawn,
    selected: draftPreview?.selected ?? selected,
    xAt,
    show,
    clear,
    onDragOver: (ev): void => {
      const d = drag.current();
      if (d === undefined) return;
      ev.preventDefault();
      show(target.dropping(d, xAt(ev)));
    },
    onDrop: (ev): void => {
      ev.preventDefault();
      drag.end();
      clear();
      if (draft !== undefined) dispatch(draftAction(draft));
    },
  };
}
