import type { Dispatch } from "react";
import type { DragEvent } from "react";
import type { JSX } from "react";
import type { ReactNode } from "react";
import type { PointerEvent } from "react";
import type { RefObject } from "react";
import { useMemo } from "react";
import { useRef } from "react";
import { useState } from "react";
import type { Analysis } from "../../core/analysis";
import { analyze } from "../../core/analysis";
import { CATALOGUE } from "../../core/cutcheck/kit";
import type { Element } from "../../core/element";
import type { ElementPatch } from "../../core/element";
import type { ElementType } from "../../core/element";
import type { NamingOptions } from "../../core/naming/whelan";
import type { SequenceEdit } from "../../core/sequence";
import { insertElement } from "../../core/sequence";
import { placeElement } from "../../core/sequence";
import type { DragSource } from "../drag";
import type { DesignerAction } from "../state/designer";
import { Board } from "./Board";
import { DrawingBar } from "./DrawingBar";
import { elementEnds } from "./elementEnds";
import { ProfileSummary } from "../summary/ProfileSummary";
import { ElementPath } from "./ElementPath";
import type { HandleAxis } from "./Handles";
import { Handles } from "./Handles";
import type { ElementGesture } from "./gesture";
import { gestureFor } from "./gesture";
import { elementSpans } from "./insertion";
import { insertionAt } from "./insertion";
import type { DragStart } from "./resize";
import { resizePatch } from "./resize";
import { stepPatch } from "./resize";
import { runData } from "../../core/geometry/svgPath";
import { toScreen } from "../../core/geometry/svgPath";
import { grid } from "./viewport";
import { inchesAt } from "./viewport";
import { viewport } from "./viewport";

const BOX_PAD_PX = 6;

/** A press on the drawing: on an element, or on one of the selected element's handles. */
type PointerDrag =
  | {
      readonly kind: "element";
      readonly k: number;
      readonly x0: number;
      readonly y0: number;
      readonly start: DragStart;
      gesture: ElementGesture | undefined;
      slot: number | undefined;
    }
  | {
      readonly kind: "handle";
      readonly k: number;
      readonly x0: number;
      readonly y0: number;
      readonly start: DragStart;
      readonly handle: HandleAxis;
    };

/** Where a dragged element would go if it were dropped now; drawn but not yet applied. */
type Draft =
  | { readonly kind: "place"; readonly from: number; readonly slot: number }
  | { readonly kind: "insert"; readonly elementType: ElementType; readonly slot: number };

function sameDraft(a: Draft | undefined, b: Draft): boolean {
  return a !== undefined && a.kind === b.kind && a.slot === b.slot;
}

function applyDraft(els: ReadonlyArray<Element>, d: Draft): SequenceEdit {
  return d.kind === "place"
    ? placeElement(els, d.from, d.slot)
    : insertElement(els, d.elementType, d.slot);
}

function startOf(e: Element): DragStart {
  return { w: e.w, h: e.h, step: e.step };
}

/**
 * The profile on a 1⁄16″ grid. Click an element to select it; drag it sideways to
 * move it along the profile, or up and down to set its step; drag the selected element's handles
 * to resize it; drop a palette element or card onto the profile to place it. While an element is
 * moved or dropped, the drawing shows the profile rebuilt with it in place; nothing changes until
 * it is let go.
 */
export function ProfileDrawing({
  els,
  analysis,
  opts,
  selected,
  ppi,
  dispatch,
  drag,
  actions,
}: {
  els: ReadonlyArray<Element>;
  analysis: Analysis;
  opts: NamingOptions;
  selected: number | undefined;
  ppi: number;
  dispatch: Dispatch<DesignerAction>;
  drag: RefObject<DragSource | undefined>;
  actions: ReactNode;
}): JSX.Element {
  const pointer = useRef<PointerDrag | undefined>(undefined);
  const [draft, setDraft] = useState<Draft | undefined>(undefined);

  const edit = useMemo(
    () => (draft === undefined ? undefined : applyDraft(els, draft)),
    [els, draft],
  );
  const shown = useMemo(
    () => (edit === undefined ? analysis : analyze(edit.els, opts, CATALOGUE)),
    [edit, analysis, opts],
  );
  const shownEls = edit?.els ?? els;
  const shownSelected = edit?.selected ?? selected;
  const { profile, naming } = shown;

  const v = useMemo(() => viewport(profile, ppi), [profile, ppi]);
  const g = useMemo(() => grid(v), [v]);
  const slots = useMemo(() => elementSpans(analysis.profile), [analysis]);
  const spans = useMemo(() => elementSpans(profile), [profile]);
  const paths = useMemo(() => profile.segments.map((p) => runData(v.frame, p)), [profile, v]);
  const ends = useMemo(() => elementEnds(profile).map((p) => toScreen(v.frame, p)), [profile, v]);
  const f = v.frame;

  const slotAt = (ev: PointerEvent<SVGSVGElement> | DragEvent<SVGSVGElement>, exclude: number) => {
    const left = ev.currentTarget.getBoundingClientRect().left;
    return insertionAt(slots, inchesAt(v, ev.clientX - left), exclude).slot;
  };
  const show = (d: Draft): void => {
    if (!sameDraft(draft, d)) setDraft(d);
  };
  const update = (e: Element, patch: ElementPatch): void => {
    dispatch({ type: "update", id: e.id, patch });
  };

  const endPointer = (): void => {
    pointer.current = undefined;
    setDraft(undefined);
  };

  const onPointerMove = (ev: PointerEvent<SVGSVGElement>): void => {
    const pd = pointer.current;
    if (pd === undefined) return;
    const dx = ev.clientX - pd.x0;
    const dy = ev.clientY - pd.y0;
    const e = els[pd.k];
    if (e === undefined) return;
    if (pd.kind === "handle") {
      const delta = (pd.handle.axis === "w" ? dx : dy) / ppi;
      const keepRatio = ev.shiftKey || ev.metaKey;
      update(e, resizePatch(e, pd.k === 0, pd.start, pd.handle.axis, delta, keepRatio));
      return;
    }
    pd.gesture ??= gestureFor(dx, dy);
    if (pd.gesture === "step") {
      update(e, stepPatch(e, pd.k === 0, pd.start, -dy / ppi));
    } else if (pd.gesture === "reorder") {
      pd.slot = slotAt(ev, pd.k);
      show({ kind: "place", from: pd.k, slot: pd.slot });
    }
  };

  const onPointerUp = (): void => {
    const pd = pointer.current;
    if (pd?.kind === "element" && pd.slot !== undefined) {
      dispatch({ type: "place", from: pd.k, slot: pd.slot });
    }
    endPointer();
  };

  const onDragOver = (ev: DragEvent<SVGSVGElement>): void => {
    const d = drag.current;
    if (d === undefined) return;
    ev.preventDefault();
    if (d.kind === "palette") {
      show({ kind: "insert", elementType: d.elementType, slot: slotAt(ev, -1) });
    } else {
      show({ kind: "place", from: d.index, slot: slotAt(ev, d.index) });
    }
  };

  const onDrop = (ev: DragEvent<SVGSVGElement>): void => {
    ev.preventDefault();
    const d = draft;
    drag.current = undefined;
    setDraft(undefined);
    if (d === undefined) return;
    if (d.kind === "insert") {
      dispatch({ type: "insert", elementType: d.elementType, index: d.slot });
    } else {
      dispatch({ type: "place", from: d.from, slot: d.slot });
    }
  };

  const onDragLeave = (ev: DragEvent<SVGSVGElement>): void => {
    if (ev.relatedTarget instanceof Node && ev.currentTarget.contains(ev.relatedTarget)) return;
    if (pointer.current === undefined) setDraft(undefined);
  };

  const selIndex = shownEls.findIndex((e) => e.id === shownSelected);
  const selEl = shownEls[selIndex];
  const selSpan = spans[selIndex];
  const [bx0, by0] = selSpan === undefined ? [0, 0] : toScreen(f, [selSpan.lo, selSpan.top]);
  const [bx1, by1] = selSpan === undefined ? [0, 0] : toScreen(f, [selSpan.hi, selSpan.bottom]);
  const box = {
    x0: bx0 - BOX_PAD_PX,
    y0: by0 - BOX_PAD_PX,
    x1: bx1 + BOX_PAD_PX,
    y1: by1 + BOX_PAD_PX,
  };

  return (
    <section className="panel drawing" aria-label="Profile">
      <DrawingBar
        actions={actions}
        ppi={ppi}
        onZoom={(next) => {
          dispatch({ type: "zoom", ppi: next });
        }}
      />
      <ProfileSummary analysis={analysis} count={els.length} />
      <div className="canvas">
        <svg
          width={v.width}
          height={v.height}
          role="img"
          aria-label={`Molding profile: ${naming.name}`}
          onPointerDown={(ev) => {
            if (pointer.current !== undefined) ev.currentTarget.setPointerCapture(ev.pointerId);
            else if (ev.button === 0) dispatch({ type: "deselect" });
          }}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={endPointer}
          onDragOver={onDragOver}
          onDrop={onDrop}
          onDragLeave={onDragLeave}
        >
          <Board
            v={v}
            lines={g.lines}
            labels={g.labels}
            profile={profile}
            empty={shownEls.length === 0}
          />
          {shownEls.map((e, k) => {
            const d = paths[k];
            const span = spans[k];
            const check = shown.cut.elements[k];
            if (d === undefined || span === undefined || check === undefined) return null;
            return (
              <ElementPath
                key={e.id}
                d={d}
                span={span}
                frame={f}
                index={k}
                code={naming.codes[k]}
                selected={e.id === shownSelected}
                level={check.level}
                onPress={(ev) => {
                  if (ev.button !== 0) return;
                  pointer.current = {
                    kind: "element",
                    k,
                    x0: ev.clientX,
                    y0: ev.clientY,
                    start: startOf(e),
                    gesture: undefined,
                    slot: undefined,
                  };
                  dispatch({ type: "select", id: e.id });
                }}
              />
            );
          })}
          {ends.map(([x, y]) => (
            <circle key={`${x},${y}`} className="element-end" cx={x} cy={y} r={3} />
          ))}
          {selSpan !== undefined && (
            <rect
              className="select-box"
              x={box.x0}
              y={box.y0}
              width={box.x1 - box.x0}
              height={box.y1 - box.y0}
            />
          )}
          {selEl !== undefined && selSpan !== undefined && draft === undefined && (
            <Handles
              e={selEl}
              box={box}
              onStart={(handle, ev) => {
                if (ev.button !== 0) return;
                pointer.current = {
                  kind: "handle",
                  k: selIndex,
                  x0: ev.clientX,
                  y0: ev.clientY,
                  start: startOf(selEl),
                  handle,
                };
                dispatch({ type: "checkpoint" });
              }}
            />
          )}
        </svg>
      </div>
      <p className="legend">
        Viewed from the rear of the plane, board edge on the left. Drag an element sideways to move
        it along the profile; the drawing shows where it will land, and nothing changes until you
        let go. Drag it up or down to raise or drop it. The selected element has handles for its
        width and height; hold Shift or ⌘ to keep its proportions. Drop palette elements onto the
        profile to insert them. Amber: cuttable with a compromise. Red: can’t be cut with standard
        planes. Dots: where one element ends and the next begins, so an astragal’s fillets show as
        part of it. Purple dashed: the chord from the board edge to the face. Plain dashed: the
        board face.
      </p>
    </section>
  );
}
