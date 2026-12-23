import type { JSX } from "react";
import type { PointerEvent } from "react";
import type { ReactNode } from "react";
import { Fragment } from "react";
import { useCallback } from "react";
import { useMemo } from "react";
import { useState } from "react";
import type { Point } from "../../core/geometry/primitives";
import { toScreen } from "../../core/geometry/svgPath";
import type { DropZone } from "../drag/dropZone";
import { useDropZone } from "../drag/dropZone";
import { useCoarsePointer } from "../events/useCoarsePointer";
import { isPrintable } from "../export/PrintButton";
import { useDesigner } from "../state/designerContext";
import { stoppedFields } from "../state/faceStop";
import type { ProfileSides } from "../state/profileDescription";
import { describeProfile } from "../state/profileDescription";
import { Board } from "./Board";
import type { Draft } from "./draft";
import type { DrawingLabels } from "./drawingLabels";
import { drawingLabels } from "./drawingLabels";
import { labelledView } from "./drawingLabels";
import { labelMeasure } from "./labelMetric";
import type { Drawn } from "./drawnElements";
import type { Marked } from "./drawnElements";
import { DrawingBar } from "./DrawingBar";
import { boardEnds } from "./elementEnds";
import { ElementLayer } from "./ElementLayer";
import type { Knob } from "./Handles";
import { MarksCheckbox } from "./MarksCheckbox";
import type { Held } from "./SelectionBox";
import { SelectionBox } from "./SelectionBox";
import { useSelection } from "./SelectionBox";
import { holdTouches } from "./touchHold";
import type { Carry } from "./useCarry";
import { useCarry } from "./useCarry";
import type { DraftDrawing } from "./useDraftDrawing";
import { useDraftDrawing } from "./useDraftDrawing";
import { useFittedScale } from "./useFittedScale";
import { usePointerDrag } from "./usePointerDrag";
import type { Viewport } from "./viewport";
import { screenGrid } from "./viewport";
import { SCREEN_LAYOUT } from "./screenLayout";

/** What a {@link ProfileDrawing} draws, at what scale, and what it shows above the drawing. */
export interface ProfileDrawingProps {
  readonly profile: ProfileSides;
  readonly selected: number | undefined;
  readonly ppi: number;
  readonly actions: ReactNode;
  readonly summary: ReactNode;
  /**
   * What a phone shows under the drawing and its marks checkbox, which then come before the bar
   * and summary.
   */
  readonly beneath?: ReactNode;
}

/**
 * The element ends, when `marks` are shown, a ring on each of the `cuts`, the spots that can't be
 * cut, and where a carried element would land: the slot along a side it would go into, or the
 * center line's drop zone while it is a target, each from the top of `view` to its bottom. A
 * feather edge isn't marked.
 */
function CanvasMarks({
  marks,
  shown,
  view,
  cuts,
}: {
  readonly marks: boolean;
  readonly shown: DraftDrawing;
  readonly view: Viewport;
  readonly cuts: ReadonlyArray<Point>;
}): JSX.Element {
  const { board, draft, target } = shown;
  const top = -view.above;
  const bottom = view.height - view.above;
  const ends = useMemo(() => boardEnds(board).map((p) => toScreen(view.frame, p)), [board, view]);
  const at = draft === undefined ? undefined : target.markAt(draft);
  const markX = at === undefined ? undefined : toScreen(view.frame, [at, 0])[0];
  return (
    <>
      {marks &&
        ends.map(([x, y], k) => (
          <circle key={k} className="element-end" cx={x} cy={y} r={SCREEN_LAYOUT.endRadius} />
        ))}
      {cuts.map(([x, y], k) => (
        <circle key={k} className="cut-spot" cx={x} cy={y} r={SCREEN_LAYOUT.cutSpotRadius} />
      ))}
      {markX !== undefined && (
        <line className="insert-mark" x1={markX} y1={top} x2={markX} y2={bottom} />
      )}
      {draft?.kind === "center" && (
        <rect
          className="center-target"
          x={toScreen(view.frame, [target.zoneMid - draft.width / 2, 0])[0]}
          y={top}
          width={draft.width * view.ppi}
          height={view.height}
        />
      )}
    </>
  );
}

/**
 * The id of the element carried away from its place, which the drawing shows as a gap: one
 * carried from the drawing, or a card carried over it.
 */
function carriedId(
  carry: Carry | undefined,
  draft: Draft | undefined,
  drawn: ReadonlyArray<Drawn>,
): number | undefined {
  if (carry?.moving === true) return carry.id;
  if (draft?.kind !== "place") return undefined;
  return drawn.find((x) => x.editable && x.side === draft.side && x.k === draft.from)?.e.id;
}

/** A ref that makes the drawing `zone`, keeping touches on its elements and handles for drags. */
function useCanvasRef(zone: DropZone): (svg: SVGSVGElement) => () => void {
  const dropRef = useDropZone(zone);
  return useCallback(
    (svg: SVGSVGElement) => {
      const release = holdTouches(svg);
      const unzone = dropRef(svg);
      return (): void => {
        release();
        unzone();
      };
    },
    [dropRef],
  );
}

/**
 * The spots of `profile` that can't be cut, in pixels, and, when `marks` are shown, where the
 * drawing's labels go, clear of one another, of those spots and of the selected element's handles,
 * its `knobs`, the `held` element's label clear of its box too, with the view of the drawing made
 * larger to show every label. The labels are measured with the hidden text given to `probe`, in
 * whatever font the page draws them.
 */
function useCanvasLabels(
  profile: ProfileSides,
  shown: DraftDrawing,
  marks: boolean,
  marked: Marked,
  selection: { readonly held: Held | undefined; readonly knobs: ReadonlyArray<Knob> },
): {
  readonly cuts: ReadonlyArray<Point>;
  readonly labels: DrawingLabels | undefined;
  readonly view: Viewport;
  readonly probe: (text: SVGTextElement | null) => void;
} {
  const { drawn, board, view } = shown;
  const [probe, setProbe] = useState<SVGTextElement | null>(null);
  const measure = useMemo(() => labelMeasure(probe), [probe]);
  const { cutSpots } = describeProfile(profile);
  const cuts = useMemo(
    () => cutSpots.filter((s) => s.level === "cannotCut").map((s) => toScreen(view.frame, s.at)),
    [cutSpots, view],
  );
  const { selected, lifted, carried } = marked;
  const { held, knobs } = selection;
  const empty = profile.left.length === 0;
  const labels = useMemo(
    () =>
      marks
        ? drawingLabels({
            drawn,
            marked: { selected, lifted, carried },
            board,
            frame: view.frame,
            empty,
            held,
            knobs,
            cuts,
            measure,
          })
        : undefined,
    [marks, drawn, selected, lifted, carried, board, view, empty, held, knobs, cuts, measure],
  );
  const labelled = useMemo(
    () => (labels === undefined ? view : labelledView(view, labels)),
    [view, labels],
  );
  return { cuts, labels, view: labelled, probe: setProbe };
}

interface CanvasProps {
  readonly profile: ProfileSides;
  readonly selected: number | undefined;
  readonly ppi: number;
  readonly marks: boolean;
}

/** The drawing itself: the board, its elements and marks, pressed, dragged and dropped on. */
function ProfileCanvas({ profile, selected, ppi, marks }: CanvasProps): JSX.Element {
  const { dispatch, faceStop } = useDesigner();
  const coarse = useCoarsePointer();
  const shown = useDraftDrawing(profile, ppi, coarse);
  const gridMarks = useMemo(() => screenGrid(shown.view), [shown.view]);
  const pointer = usePointerDrag({ profile, twoSided: shown.board.right !== undefined, ppi });
  const { carry, pressElement } = useCarry();
  const carried = carriedId(carry, shown.draft, shown.drawn);
  const { held, handles, knobs } = useSelection(
    profile,
    selected,
    shown,
    { carrying: carried !== undefined, coarse },
    pointer.pressHandle,
  );
  const marked = { selected, lifted: carry?.id, carried };
  const { cuts, labels, view, probe } = useCanvasLabels(profile, shown, marks, marked, {
    held,
    knobs,
  });
  const press = (x: Drawn, ev: PointerEvent<SVGElement>): void => {
    pressElement(x, ev, view);
  };
  const svgRef = useCanvasRef(shown.zone);
  return (
    <svg
      width={view.width}
      height={view.height}
      viewBox={`0 ${-view.above} ${view.width} ${view.height}`}
      preserveAspectRatio="xMinYMin meet"
      data-drop="drawing"
      ref={svgRef}
      role="img"
      aria-label={`Molding profile: ${describeProfile(profile).title.name}`}
      onPointerDown={(ev) => {
        if (pointer.pressing || carry !== undefined) {
          ev.currentTarget.setPointerCapture(ev.pointerId);
        } else if (ev.button === 0) dispatch({ type: "deselect" });
      }}
      onPointerMove={pointer.onPointerMove}
      onPointerUp={pointer.release}
      onPointerCancel={pointer.release}
    >
      <text className="label-probe" ref={probe} />
      <Board
        view={view}
        lines={gridMarks.lines}
        labels={gridMarks.labels}
        board={shown.board}
        empty={profile.left.length === 0}
        chord={labels?.chord}
      />
      <ElementLayer
        drawn={shown.drawn}
        frame={view.frame}
        labels={labels?.elements}
        marked={marked}
        coarse={coarse}
        onPress={press}
      />
      <CanvasMarks marks={marks} shown={shown} view={view} cuts={cuts} />
      {held !== undefined && (
        <SelectionBox
          box={held.box}
          handles={handles}
          stopped={stoppedFields(faceStop, held.selection.e.id)}
          coarse={coarse}
          onPress={(ev) => {
            press(held.selection, ev);
          }}
        />
      )}
    </svg>
  );
}

/**
 * The profile on a 1⁄16″ grid, with the right side of a two-sided profile on the board's right
 * edge. Click an element to select it; drag it to carry it, or a palette element or card, over the
 * profile, where a mark shows where it would land, and let go to place it there, or over a list
 * to place it in the list; let go anywhere else to leave it where it was. Drag the selected
 * element's handles to resize it, and its step handle up or down to set its step. A mirrored right
 * side is drawn but not pressed. Nothing changes until an element is let go. `summary` is shown
 * above the drawing, and the profile's name labels it. The bar holds the checkbox that shows or
 * hides the element ends, chord and numbers; given what goes `beneath` the drawing, the drawing
 * comes first, then the checkbox, then that, then the bar and summary. The scale fits the profile
 * to the window until the scale slider is moved.
 */
export function ProfileDrawing({
  profile,
  selected,
  ppi,
  actions,
  summary,
  beneath,
}: ProfileDrawingProps): JSX.Element {
  const { dispatch } = useDesigner();
  const [marks, setMarks] = useState(true);
  const canvasRef = useFittedScale(describeProfile(profile).board);
  const phone = beneath !== undefined;
  const checkbox = <MarksCheckbox key="marks" marks={marks} onMarks={setMarks} />;
  const heading = [
    <DrawingBar
      key="bar"
      actions={
        <>
          {actions}
          {!phone && checkbox}
        </>
      }
      ppi={ppi}
      onZoom={(next) => {
        dispatch({ type: "zoom", ppi: next });
      }}
      printable={isPrintable(profile)}
    />,
    <Fragment key="summary">{summary}</Fragment>,
  ];
  const canvas = (
    <div key="canvas" className="canvas" ref={canvasRef}>
      <ProfileCanvas profile={profile} selected={selected} ppi={ppi} marks={marks} />
    </div>
  );
  return (
    <section className="dtaw-panel drawing" aria-label="Profile">
      {phone
        ? [canvas, checkbox, <Fragment key="beneath">{beneath}</Fragment>, ...heading]
        : [...heading, canvas]}
      <p className="legend">Viewed from the rear of the plane, board edge on the left.</p>
    </section>
  );
}
