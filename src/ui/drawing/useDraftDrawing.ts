import { useMemo } from "react";
import { useState } from "react";
import type { BoardLayout } from "../../core/geometry/board";
import type { DragSource } from "../drag/dragSource";
import type { Outline } from "../drag/dragGhost";
import type { DropPoint } from "../drag/dropZone";
import type { DropZone } from "../drag/dropZone";
import { useDesigner } from "../state/designerContext";
import type { ProfileSides } from "../state/profileDescription";
import { describeProfile } from "../state/profileDescription";
import type { Draft } from "./draft";
import { draftAction } from "./draft";
import { sameDraft } from "./draft";
import type { Drawn } from "./drawnElements";
import { drawnElements } from "./drawnElements";
import type { DropTarget } from "./dropTarget";
import { dropTarget } from "./dropTarget";
import { drawnOutline } from "./outline";
import { newOutline } from "./outline";
import type { Viewport } from "./viewport";
import { inchesAt } from "./viewport";
import { viewport } from "./viewport";

/** The profile as drawn while an element may be carried over it, and the drawing as a drop zone. */
export interface DraftDrawing {
  /** Where a carried element would go, marked but not yet applied. */
  readonly draft: Draft | undefined;
  /** The board as the profile builds it, and where carried elements would go on it. */
  readonly board: BoardLayout;
  readonly target: DropTarget;
  readonly view: Viewport;
  readonly drawn: ReadonlyArray<Drawn>;
  readonly zone: DropZone;
}

/**
 * The drawing of `profile` at `ppi` pixels an inch, as a drop zone. While an element, a palette
 * element or a card is carried over it, the profile stays as it is and the draft says where it
 * would go; dropped, it goes there. Over the drawing, a palette element or card is carried as its
 * outline at the drawing's scale. The view leaves room for touch knobs for a `coarse` pointer.
 */
export function useDraftDrawing(profile: ProfileSides, ppi: number, coarse: boolean): DraftDrawing {
  const { dispatch } = useDesigner();
  const [draft, setDraft] = useState<Draft | undefined>(undefined);
  const { board } = describeProfile(profile);
  const target = useMemo(() => dropTarget(board, profile, ppi), [board, profile, ppi]);
  const view = useMemo(() => viewport(board, ppi, coarse), [board, ppi, coarse]);
  const drawn = useMemo(() => drawnElements(profile, view.frame), [profile, view]);
  const xAt = (at: DropPoint): number =>
    inchesAt(view, at.clientX - at.currentTarget.getBoundingClientRect().left);
  const outline = (d: DragSource): Outline | undefined => {
    if (d.kind === "palette") return newOutline(d.elementType, ppi);
    const x = drawn.find((y) => y.editable && y.side === d.side && y.k === d.index);
    return x === undefined ? undefined : drawnOutline(x, view.frame, undefined);
  };
  return {
    draft,
    board,
    target,
    view,
    drawn,
    zone: {
      over: (d, at): void => {
        const next = target.dropping(d, xAt(at));
        if (!sameDraft(draft, next)) setDraft(next);
      },
      leave: (): void => {
        setDraft(undefined);
      },
      drop: (d, at): void => {
        setDraft(undefined);
        dispatch(draftAction(target.dropping(d, xAt(at))));
      },
      outline,
    },
  };
}
