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
import type { ProfileElement } from "../../core/element";
import type { ElementPatch } from "../../core/element";
import { buildBoard } from "../../core/geometry/board";
import { elementShape } from "../../core/geometry/elements";
import { TYPE_INFO } from "../../core/element";
import { sizeSliders } from "../../core/params";
import { stepSpec } from "../../core/params";
import type { Profile } from "../../core/geometry/build";
import { DEFAULT_NAMING_OPTIONS } from "../../core/naming/whelan";
import type { CenterSource } from "../../core/sides";
import type { RightSide } from "../../core/sides";
import type { Side } from "../../core/sides";
import { builtRight } from "../../core/sides";
import { toCenter } from "../../core/sides";
import type { Primitive } from "../../core/geometry/primitives";
import { bounds } from "../../core/geometry/primitives";
import { endPoint } from "../../core/geometry/primitives";
import { startPoint } from "../../core/geometry/primitives";
import type { DragSource } from "../drag";
import { centerSource } from "../drag";
import { leftElement } from "../drag";
import type { DesignerAction } from "../state/designer";
import { Board } from "./Board";
import type { Draft } from "./draft";
import { preview } from "./draft";
import { sameDraft } from "./draft";
import { DrawingBar } from "./DrawingBar";
import { elementEnds } from "./elementEnds";
import { ElementPath } from "./ElementPath";
import type { HandleGrip } from "./Handles";
import { gripResize } from "./Handles";
import { Handles } from "./Handles";
import type { ElementGesture } from "./gesture";
import { gestureFor } from "./gesture";
import { growsDown } from "./growth";
import type { Span } from "./spans";
import { elementSpans } from "./spans";
import { slotAt } from "./spans";
import type { DragStart } from "./resize";
import { resizePatch } from "./resize";
import { stepPatch } from "./resize";
import { runData } from "../../core/geometry/svgPath";
import { toScreen } from "../../core/geometry/svgPath";
import { grid } from "./viewport";
import { inchesAt } from "./viewport";
import { viewport } from "./viewport";
import { SCREEN_LAYOUT } from "./viewport";

/** Where a drawn element is: on one side, or on the center line between them. */
type Place = Side | "center";

/** A press on the drawing: on an element, or on one of the selected element's handles. */
type PointerDrag =
  | {
      readonly kind: "element";
      readonly side: Place;
      readonly k: number;
      readonly x0: number;
      readonly y0: number;
      readonly start: DragStart;
      readonly gesture: ElementGesture | undefined;
      readonly slot: number | undefined;
      readonly center: boolean;
    }
  | {
      readonly kind: "handle";
      readonly side: Place;
      readonly k: number;
      readonly x0: number;
      readonly y0: number;
      readonly start: DragStart;
      readonly handle: HandleGrip;
    };

/** One element as drawn: which side it is on, and whether it can be pressed. */
interface Drawn {
  readonly e: ProfileElement;
  readonly side: Place;
  readonly k: number;
  readonly d: string;
  readonly span: Span;
  readonly label: string;
  readonly editable: boolean;
}

function startOf(e: ProfileElement): DragStart {
  return { w: e.w, h: e.h, step: e.step };
}

/**
 * The profile on a 1⁄16″ grid, with the right side of a two-sided profile on the
 * board's right edge. Click an element to select it; drag it sideways to move it along its side,
 * or up and down to set its step; drag the selected element's handles to resize it; drop a palette
 * element or card onto the profile to place it. A mirrored right side is drawn but not pressed.
 * While an element is moved or dropped, the drawing shows the profile rebuilt with it in place;
 * nothing changes until it is let go. `rightAnalysis` is of the right side's own elements;
 * `summary` is shown above the drawing and `name` labels it.
 */
export function ProfileDrawing({
  left,
  analysis,
  right,
  rightAnalysis,
  selected,
  ppi,
  dispatch,
  drag,
  actions,
  summary,
  name,
}: {
  left: ReadonlyArray<ProfileElement>;
  analysis: Analysis;
  right: RightSide;
  rightAnalysis: Analysis;
  selected: number | undefined;
  ppi: number;
  dispatch: Dispatch<DesignerAction>;
  drag: RefObject<DragSource | undefined>;
  actions: ReactNode;
  summary: ReactNode;
  name: string;
}): JSX.Element {
  const pointer = useRef<PointerDrag | undefined>(undefined);
  const [draft, setDraft] = useState<Draft | undefined>(undefined);
  const [marks, setMarks] = useState(true);
  const committed = useMemo(
    () => buildBoard(left, builtRight(left, right), right.center),
    [left, right],
  );
  const elementAt = (side: Place, k: number): ProfileElement | undefined =>
    side === "center" ? right.center : (side === "left" ? left : right.elements)[k];

  const draftPreview = useMemo(() => preview(left, right, draft), [left, right, draft]);
  const shownLeft = draftPreview?.left ?? left;
  const shownRightElements = draftPreview?.rightElements ?? right.elements;
  const shownLeftAnalysis = useMemo(
    () => (shownLeft === left ? analysis : analyze(shownLeft, DEFAULT_NAMING_OPTIONS)),
    [shownLeft, left, analysis],
  );
  const shownRightAnalysis = useMemo(
    () =>
      shownRightElements === right.elements
        ? rightAnalysis
        : analyze(shownRightElements, DEFAULT_NAMING_OPTIONS),
    [shownRightElements, right, rightAnalysis],
  );
  const drawnRight = right.mirror ? shownLeft : shownRightElements;
  const drawnRightAnalysis = right.mirror
    ? shownLeftAnalysis
    : shownRightElements.length > 0
      ? shownRightAnalysis
      : undefined;
  const board = useMemo(
    () =>
      buildBoard(
        shownLeft,
        right.mirror ? shownLeft : shownRightElements.length > 0 ? shownRightElements : undefined,
        right.center,
      ),
    [shownLeft, shownRightElements, right.mirror, right.center],
  );
  const shownSelected = draftPreview?.selected ?? selected;

  const view = useMemo(() => viewport(board, ppi), [board, ppi]);
  const gridMarks = useMemo(() => grid(view), [view]);
  const frame = view.frame;

  const drawn = useMemo((): ReadonlyArray<Drawn> => {
    const sideItems = (
      side: Side,
      list: ReadonlyArray<ProfileElement>,
      profile: Profile,
      a: Analysis,
      editable: boolean,
    ): ReadonlyArray<Drawn> => {
      const spans = elementSpans(profile);
      return list.map((e, k): Drawn => {
        const code = a.naming.codes[k];
        return {
          e,
          side,
          k,
          d: runData(frame, profile.segments[k] as ReadonlyArray<Primitive>),
          span: spans[k] as Span,
          label: code === undefined ? String(k + 1) : `${k + 1} ${code}`,
          editable,
        };
      });
    };
    const out = [...sideItems("left", shownLeft, board.left, shownLeftAnalysis, true)];
    if (board.right !== undefined && drawnRightAnalysis !== undefined) {
      out.push(...sideItems("right", drawnRight, board.right, drawnRightAnalysis, !right.mirror));
    }
    if (board.center.length > 0) {
      const b = bounds(board.center);
      out.push({
        e: right.center,
        side: "center",
        k: 0,
        d: runData(frame, board.center),
        span: { lo: b.minX, hi: b.maxX, mid: (b.minX + b.maxX) / 2, top: b.maxY, bottom: b.minY },
        label: `℄ ${TYPE_INFO[right.center.type].code}`,
        editable: true,
      });
    }
    return out;
  }, [
    board,
    shownLeft,
    shownLeftAnalysis,
    drawnRight,
    drawnRightAnalysis,
    right.mirror,
    right.center,
    frame,
  ]);

  const ends = useMemo(() => {
    const pts = [...elementEnds(board.left)];
    if (board.right !== undefined) pts.push(...elementEnds(board.right));
    const first = board.center[0];
    const last = board.center[board.center.length - 1];
    if (first !== undefined && last !== undefined) pts.push(startPoint(first), endPoint(last));
    const seen = new Map<string, readonly [number, number]>();
    for (const p of pts) {
      const s = toScreen(frame, p);
      const digits = SCREEN_LAYOUT.endPrecision;
      seen.set(`${s[0].toFixed(digits)},${s[1].toFixed(digits)}`, s);
    }
    return [...seen];
  }, [board, frame]);

  const xAt = (ev: PointerEvent<SVGSVGElement> | DragEvent<SVGSVGElement>): number =>
    inchesAt(view, ev.clientX - ev.currentTarget.getBoundingClientRect().left);
  const slotOn = (side: Side, x: number, exclude: number): number => {
    const profile = (side === "left" ? committed.left : committed.right) as Profile;
    return slotAt(elementSpans(profile), x, exclude, { mirrored: side === "right" });
  };
  const dropSide = (x: number): Side => {
    const r = committed.right;
    if (r === undefined || right.mirror) return "left";
    return x > (committed.left.endX + r.endX) / 2 ? "right" : "left";
  };
  const zoneMid =
    committed.center.length > 0
      ? (committed.left.endX + bounds(committed.center).maxX) / 2
      : committed.left.endX;
  const centerDraft = (x: number, source: CenterSource): Draft | undefined => {
    if (committed.right === undefined) return undefined;
    const s = toCenter(left, right, source);
    if (s === undefined) return undefined;
    const b = bounds(elementShape(s.right.center, undefined));
    const width = Math.max(b.maxX - b.minX, (2 * SCREEN_LAYOUT.centerReach) / ppi);
    return Math.abs(x - zoneMid) < width / 2 ? { kind: "center", source, width } : undefined;
  };
  const show = (d: Draft): void => {
    if (!sameDraft(draft, d)) setDraft(d);
  };
  const update = (
    side: Place,
    e: ProfileElement,
    patch: Pick<ElementPatch, "w" | "h" | "step">,
  ): void => {
    dispatch(
      side === "center" ? { type: "updateCenter", patch } : { type: "update", id: e.id, patch },
    );
  };

  const pressOf = (x: Drawn): ((ev: PointerEvent<SVGElement>) => void) | undefined =>
    x.editable
      ? (ev): void => {
          if (ev.button !== 0) return;
          pointer.current = {
            kind: "element",
            side: x.side,
            k: x.k,
            x0: ev.clientX,
            y0: ev.clientY,
            start: startOf(x.e),
            gesture: undefined,
            slot: undefined,
            center: false,
          };
          dispatch({ type: "select", id: x.e.id });
        }
      : undefined;

  const endPointer = (): void => {
    pointer.current = undefined;
    setDraft(undefined);
  };

  const onPointerMove = (ev: PointerEvent<SVGSVGElement>): void => {
    const held = pointer.current;
    if (held === undefined) return;
    const dx = ev.clientX - held.x0;
    const dy = ev.clientY - held.y0;
    const e = elementAt(held.side, held.k);
    if (e === undefined) return;
    if (held.kind === "handle") {
      const r = gripResize(held.handle, dx, dy, ev.shiftKey || ev.metaKey);
      const sliders = sizeSliders(e, { center: held.side === "center" });
      update(held.side, e, resizePatch(sliders, held.start, r.axis, r.delta / ppi, r.keepRatio));
      return;
    }
    if (held.side === "center") return;
    const gesture = held.gesture ?? gestureFor(dx, dy);
    if (gesture !== held.gesture) pointer.current = { ...held, gesture };
    if (gesture === "step") {
      const spec = stepSpec({ innermost: held.k === 0 && committed.right === undefined });
      update(held.side, e, stepPatch(spec, held.start, -dy / ppi));
    } else if (gesture === "reorder") {
      const x = xAt(ev);
      const c = centerDraft(x, { kind: "side", side: held.side, index: held.k });
      const slot = slotOn(held.side, x, held.k);
      pointer.current = { ...held, gesture, center: c !== undefined, slot };
      show(c ?? { kind: "place", side: held.side, from: held.k, slot });
    }
  };

  const onPointerUp = (): void => {
    const held = pointer.current;
    if (held?.kind === "element" && held.side !== "center" && held.slot !== undefined) {
      dispatch(
        held.center
          ? { type: "center", source: { kind: "side", side: held.side, index: held.k } }
          : { type: "place", side: held.side, from: held.k, slot: held.slot },
      );
    }
    endPointer();
  };

  const onDragOver = (ev: DragEvent<SVGSVGElement>): void => {
    const d = drag.current;
    if (d === undefined) return;
    ev.preventDefault();
    const x = xAt(ev);
    if (d.kind === "palette") {
      const side = dropSide(x);
      show(
        centerDraft(x, centerSource(d)) ?? {
          kind: "insert",
          side,
          elementType: d.elementType,
          slot: slotOn(side, x, -1),
        },
      );
    } else {
      show(
        centerDraft(x, centerSource(d)) ?? {
          kind: "place",
          side: d.side,
          from: d.index,
          slot: slotOn(d.side, x, d.index),
        },
      );
    }
  };

  const onDrop = (ev: DragEvent<SVGSVGElement>): void => {
    ev.preventDefault();
    const d = draft;
    drag.current = undefined;
    setDraft(undefined);
    if (d === undefined) return;
    if (d.kind === "center") {
      dispatch({ type: "center", source: d.source });
    } else if (d.kind === "insert") {
      dispatch({ type: "insert", side: d.side, elementType: d.elementType, index: d.slot });
    } else {
      dispatch({ type: "place", side: d.side, from: d.from, slot: d.slot });
    }
  };

  const onDragLeave = (ev: DragEvent<SVGSVGElement>): void => {
    if (leftElement(ev) && pointer.current === undefined) setDraft(undefined);
  };

  const selection = drawn.find((x) => x.editable && x.e.id === shownSelected);
  const grip = useMemo(() => {
    if (selection === undefined || draft !== undefined) return undefined;
    return {
      selection,
      down: growsDown(left, right, selection.side, selection.k, {
        span: selection.span,
        endY: board.endY,
      }),
    };
  }, [left, right, selection, draft, board]);
  const [bx0, by0] =
    selection === undefined ? [0, 0] : toScreen(frame, [selection.span.lo, selection.span.top]);
  const [bx1, by1] =
    selection === undefined ? [0, 0] : toScreen(frame, [selection.span.hi, selection.span.bottom]);
  const box = {
    x0: bx0 - SCREEN_LAYOUT.boxPad,
    y0: by0 - SCREEN_LAYOUT.boxPad,
    x1: bx1 + SCREEN_LAYOUT.boxPad,
    y1: by1 + SCREEN_LAYOUT.boxPad,
  };

  return (
    <section className="panel drawing" aria-label="Profile">
      <DrawingBar
        actions={actions}
        ppi={ppi}
        onZoom={(next) => {
          dispatch({ type: "zoom", ppi: next });
        }}
        marks={marks}
        onMarks={setMarks}
        printable={left.length > 0}
      />
      {summary}
      <div className="canvas">
        <svg
          width={view.width}
          height={view.height}
          role="img"
          aria-label={`Molding profile: ${name}`}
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
            view={view}
            lines={gridMarks.lines}
            labels={gridMarks.labels}
            board={board}
            empty={shownLeft.length === 0}
            chord={marks}
          />
          {drawn.map((x) => {
            const press = pressOf(x);
            if (press === undefined) return null;
            const [hx0, hy0] = toScreen(frame, [x.span.lo, x.span.top]);
            const [hx1, hy1] = toScreen(frame, [x.span.hi, x.span.bottom]);
            return (
              <rect
                key={`box ${x.side} ${x.e.id}`}
                className="hit-box"
                x={hx0}
                y={hy0 - SCREEN_LAYOUT.hitPad}
                width={hx1 - hx0}
                height={hy1 - hy0 + 2 * SCREEN_LAYOUT.hitPad}
                onPointerDown={press}
              />
            );
          })}
          {drawn.map((x) => (
            <ElementPath
              key={`${x.side} ${x.editable ? "" : "mirror "}${x.e.id}`}
              d={x.d}
              span={x.span}
              frame={frame}
              label={marks ? x.label : undefined}
              selected={x.editable && x.e.id === shownSelected}
              onPress={pressOf(x)}
            />
          ))}
          {marks &&
            ends.map(([key, [x, y]]) => (
              <circle key={key} className="element-end" cx={x} cy={y} r={SCREEN_LAYOUT.endRadius} />
            ))}
          {draft?.kind === "center" && (
            <rect
              className="center-target"
              x={toScreen(frame, [zoneMid - draft.width / 2, 0])[0]}
              y={0}
              width={draft.width * ppi}
              height={view.height}
            />
          )}
          {selection !== undefined && (
            <rect
              className="select-box"
              x={box.x0}
              y={box.y0}
              width={box.x1 - box.x0}
              height={box.y1 - box.y0}
            />
          )}
          {grip !== undefined && (
            <Handles
              e={grip.selection.e}
              down={grip.down}
              box={box}
              onStart={(handle, ev) => {
                if (ev.button !== 0) return;
                pointer.current = {
                  kind: "handle",
                  side: grip.selection.side,
                  k: grip.selection.k,
                  x0: ev.clientX,
                  y0: ev.clientY,
                  start: startOf(grip.selection.e),
                  handle,
                };
                dispatch({ type: "checkpoint" });
              }}
            />
          )}
        </svg>
      </div>
      <p className="legend">Viewed from the rear of the plane, board edge on the left.</p>
    </section>
  );
}
