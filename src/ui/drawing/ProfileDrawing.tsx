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
import type { Element } from "../../core/element";
import type { ElementPatch } from "../../core/element";
import { buildBoard } from "../../core/geometry/board";
import { elementShape } from "../../core/geometry/elements";
import { TYPE_INFO } from "../../core/element";
import { centerSpecs } from "../../core/params";
import type { ParamSpec } from "../../core/params";
import { paramSpecs } from "../../core/params";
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
import type { Span } from "./insertion";
import { elementSpans } from "./insertion";
import { slotAt } from "./insertion";
import type { DragStart } from "./resize";
import { resizePatch } from "./resize";
import { stepPatch } from "./resize";
import { runData } from "../../core/geometry/svgPath";
import { toScreen } from "../../core/geometry/svgPath";
import { grid } from "./viewport";
import { inchesAt } from "./viewport";
import { viewport } from "./viewport";

const BOX_PAD_PX = 6;
const HIT_PAD_PX = 6;
const CENTER_REACH_PX = 8;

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
      gesture: ElementGesture | undefined;
      slot: number | undefined;
      center: boolean;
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
  readonly e: Element;
  readonly side: Place;
  readonly k: number;
  readonly d: string;
  readonly span: Span;
  readonly label: string;
  readonly editable: boolean;
}

function startOf(e: Element): DragStart {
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
  els,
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
  els: ReadonlyArray<Element>;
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
  const elementAt = (side: Place, k: number): Element | undefined =>
    side === "center" ? right.center : (side === "left" ? els : right.elements)[k];
  const specsOf = (side: Place, e: Element, k: number): ReadonlyArray<ParamSpec> =>
    side === "center" ? centerSpecs(e) : paramSpecs(e, k === 0 && committed.right === undefined);

  const committed = useMemo(
    () => buildBoard(els, builtRight(els, right), right.center),
    [els, right],
  );
  const pv = useMemo(() => preview(els, right, draft), [els, right, draft]);
  const leftEls = pv?.left ?? els;
  const ownEls = pv?.own ?? right.elements;
  const leftA = useMemo(
    () => (leftEls === els ? analysis : analyze(leftEls, DEFAULT_NAMING_OPTIONS)),
    [leftEls, els, analysis],
  );
  const ownA = useMemo(
    () => (ownEls === right.elements ? rightAnalysis : analyze(ownEls, DEFAULT_NAMING_OPTIONS)),
    [ownEls, right, rightAnalysis],
  );
  const rightEls = right.mirror ? leftEls : ownEls;
  const rightA = right.mirror ? leftA : ownEls.length > 0 ? ownA : undefined;
  const board = useMemo(
    () =>
      buildBoard(
        leftEls,
        right.mirror ? leftEls : ownEls.length > 0 ? ownEls : undefined,
        right.center,
      ),
    [leftEls, ownEls, right.mirror, right.center],
  );
  const shownSelected = pv?.selected ?? selected;

  const v = useMemo(() => viewport(board, ppi), [board, ppi]);
  const g = useMemo(() => grid(v), [v]);
  const f = v.frame;

  const drawn = useMemo((): ReadonlyArray<Drawn> => {
    const sideItems = (
      side: Side,
      list: ReadonlyArray<Element>,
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
          d: runData(f, profile.segments[k] as ReadonlyArray<Primitive>),
          span: spans[k] as Span,
          label: code === undefined ? String(k + 1) : `${k + 1} ${code}`,
          editable,
        };
      });
    };
    const out = [...sideItems("left", leftEls, board.left, leftA, true)];
    if (board.right !== undefined && rightA !== undefined)
      out.push(...sideItems("right", rightEls, board.right, rightA, !right.mirror));
    if (board.center.length > 0) {
      const b = bounds(board.center);
      out.push({
        e: right.center,
        side: "center",
        k: 0,
        d: runData(f, board.center),
        span: { lo: b.minX, hi: b.maxX, mid: (b.minX + b.maxX) / 2, top: b.maxY, bottom: b.minY },
        label: `℄ ${TYPE_INFO[right.center.type].code}`,
        editable: true,
      });
    }
    return out;
  }, [board, leftEls, leftA, rightEls, rightA, right.mirror, right.center, f]);

  const ends = useMemo(() => {
    const pts = [...elementEnds(board.left)];
    if (board.right !== undefined) pts.push(...elementEnds(board.right));
    const first = board.center[0];
    const last = board.center[board.center.length - 1];
    if (first !== undefined && last !== undefined) pts.push(startPoint(first), endPoint(last));
    const seen = new Map<string, readonly [number, number]>();
    for (const p of pts) {
      const s = toScreen(f, p);
      seen.set(`${s[0].toFixed(1)},${s[1].toFixed(1)}`, s);
    }
    return [...seen];
  }, [board, f]);

  const xAt = (ev: PointerEvent<SVGSVGElement> | DragEvent<SVGSVGElement>): number =>
    inchesAt(v, ev.clientX - ev.currentTarget.getBoundingClientRect().left);
  const slotOn = (side: Side, x: number, exclude: number): number => {
    const profile = (side === "left" ? committed.left : committed.right) as Profile;
    return slotAt(elementSpans(profile), x, exclude, side === "right");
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
    const s = toCenter(els, right, source);
    if (s === undefined) return undefined;
    const b = bounds(elementShape(s.right.center, undefined));
    const width = Math.max(b.maxX - b.minX, (2 * CENTER_REACH_PX) / ppi);
    return Math.abs(x - zoneMid) < width / 2 ? { kind: "center", source, width } : undefined;
  };
  const show = (d: Draft): void => {
    if (!sameDraft(draft, d)) setDraft(d);
  };
  const update = (e: Element, patch: ElementPatch): void => {
    dispatch({ type: "update", id: e.id, patch });
  };

  const pressOf = (x: Drawn): ((ev: PointerEvent<SVGElement>) => void) | undefined =>
    x.editable
      ? (ev) => {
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
    const pd = pointer.current;
    if (pd === undefined) return;
    const dx = ev.clientX - pd.x0;
    const dy = ev.clientY - pd.y0;
    const e = elementAt(pd.side, pd.k);
    if (e === undefined) return;
    const specs = specsOf(pd.side, e, pd.k);
    if (pd.kind === "handle") {
      const r = gripResize(pd.handle, dx, dy, ev.shiftKey || ev.metaKey);
      update(e, resizePatch(specs, pd.start, r.axis, r.delta / ppi, r.keepRatio));
      return;
    }
    if (pd.side === "center") return;
    pd.gesture ??= gestureFor(dx, dy);
    if (pd.gesture === "step") {
      update(e, stepPatch(specs, pd.start, -dy / ppi));
    } else if (pd.gesture === "reorder") {
      const x = xAt(ev);
      const c = centerDraft(x, { kind: "side", side: pd.side, index: pd.k });
      pd.center = c !== undefined;
      pd.slot = slotOn(pd.side, x, pd.k);
      show(c ?? { kind: "place", side: pd.side, from: pd.k, slot: pd.slot });
    }
  };

  const onPointerUp = (): void => {
    const pd = pointer.current;
    if (pd?.kind === "element" && pd.side !== "center" && pd.slot !== undefined) {
      dispatch(
        pd.center
          ? { type: "center", source: { kind: "side", side: pd.side, index: pd.k } }
          : { type: "place", side: pd.side, from: pd.k, slot: pd.slot },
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
    if (ev.relatedTarget instanceof Node && ev.currentTarget.contains(ev.relatedTarget)) return;
    if (pointer.current === undefined) setDraft(undefined);
  };

  const sel = drawn.find((x) => x.editable && x.e.id === shownSelected);
  const grip = useMemo(
    () =>
      sel === undefined || draft !== undefined
        ? undefined
        : { sel, down: growsDown(els, right, sel.side, sel.k) },
    [els, right, sel, draft],
  );
  const [bx0, by0] = sel === undefined ? [0, 0] : toScreen(f, [sel.span.lo, sel.span.top]);
  const [bx1, by1] = sel === undefined ? [0, 0] : toScreen(f, [sel.span.hi, sel.span.bottom]);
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
        marks={marks}
        onMarks={setMarks}
      />
      {summary}
      <div className="canvas">
        <svg
          width={v.width}
          height={v.height}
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
            v={v}
            lines={g.lines}
            labels={g.labels}
            board={board}
            empty={leftEls.length === 0}
            chord={marks}
          />
          {drawn.map((x) => {
            const press = pressOf(x);
            if (press === undefined) return null;
            const [hx0, hy0] = toScreen(f, [x.span.lo, x.span.top]);
            const [hx1, hy1] = toScreen(f, [x.span.hi, x.span.bottom]);
            return (
              <rect
                key={`box ${x.side} ${x.e.id}`}
                className="hit-box"
                x={hx0}
                y={hy0 - HIT_PAD_PX}
                width={hx1 - hx0}
                height={hy1 - hy0 + 2 * HIT_PAD_PX}
                onPointerDown={press}
              />
            );
          })}
          {drawn.map((x) => (
            <ElementPath
              key={`${x.side} ${x.editable ? "" : "mirror "}${x.e.id}`}
              d={x.d}
              span={x.span}
              frame={f}
              label={marks ? x.label : undefined}
              selected={x.editable && x.e.id === shownSelected}
              onPress={pressOf(x)}
            />
          ))}
          {marks &&
            ends.map(([key, [x, y]]) => (
              <circle key={key} className="element-end" cx={x} cy={y} r={3} />
            ))}
          {draft?.kind === "center" && (
            <rect
              className="center-target"
              x={toScreen(f, [zoneMid - draft.width / 2, 0])[0]}
              y={0}
              width={draft.width * ppi}
              height={v.height}
            />
          )}
          {sel !== undefined && (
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
              e={grip.sel.e}
              down={grip.down}
              box={box}
              onStart={(handle, ev) => {
                if (ev.button !== 0) return;
                pointer.current = {
                  kind: "handle",
                  side: grip.sel.side,
                  k: grip.sel.k,
                  x0: ev.clientX,
                  y0: ev.clientY,
                  start: startOf(grip.sel.e),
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
        it along its side of the profile; the drawing shows where it will land, and nothing changes
        until you let go. Drag it up or down to raise or drop it. The selected element has handles
        on the sides that move as it grows and on the corner between them: drag one out to enlarge
        it or in to shrink it; the corner keeps its proportions, as Shift or ⌘ does on the sides.
        Delete or Backspace removes it. Drop palette elements onto the profile to insert them; on a
        two-sided profile, drops right of the middle go to the right side. On a two-sided profile,
        drop a fillet, bead, astragal, flute or gothic bead on the center line to make it the center
        element. A mirrored right side is edited through the left. Dots: where one element ends and
        the next begins, so an astragal’s fillets show as part of it. Purple dashed: the chord from
        the board edge to the face. Plain dashed: the board face. Dotted: the center line of a
        two-sided profile. Faint dashed: the corner the cut removed; the dot marks 0,0, where the
        board edge meets the face, which the grid counts from.
      </p>
    </section>
  );
}
