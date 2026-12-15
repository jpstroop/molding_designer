import type { JSX } from "react";
import type { PointerEvent } from "react";
import type { ReactNode } from "react";
import { useCallback } from "react";
import { useMemo } from "react";
import { useState } from "react";
import type { BoardLayout } from "../../core/geometry/board";
import { toScreen } from "../../core/geometry/svgPath";
import { useDropZone } from "../drag/dropZone";
import { useDesigner } from "../state/designerContext";
import { classNames } from "../style/classNames";
import type { ProfileSides } from "../state/profileDescription";
import { describeProfile } from "../state/profileDescription";
import { Board } from "./Board";
import type { Draft } from "./draft";
import type { Drawn } from "./drawnElements";
import { DrawingBar } from "./DrawingBar";
import { boardEnds } from "./elementEnds";
import { ElementLayer } from "./ElementLayer";
import type { HandleProps } from "./Handles";
import { Handles } from "./Handles";
import { growsDown } from "./growth";
import type { PixelBox } from "./spans";
import { screenBox } from "./spans";
import { holdTouches } from "./touchHold";
import { useCoarsePointer } from "./useCoarsePointer";
import type { DraftDrawing } from "./useDraftDrawing";
import { useDraftDrawing } from "./useDraftDrawing";
import type { PointerDragControls } from "./usePointerDrag";
import { usePointerDrag } from "./usePointerDrag";
import type { Viewport } from "./viewport";
import { screenGrid } from "./viewport";
import { SCREEN_LAYOUT } from "./viewport";

/** What a {@link ProfileDrawing} draws, at what scale, and what it shows above the drawing. */
export interface ProfileDrawingProps {
  readonly profile: ProfileSides;
  readonly selected: number | undefined;
  readonly ppi: number;
  readonly actions: ReactNode;
  readonly summary: ReactNode;
}

/**
 * The box around the selected element, and its `handles` unless they are undefined. For a
 * `coarse` pointer a press anywhere in the box takes hold of the element, through `onPress`.
 */
function SelectionBox({
  box,
  handles,
  coarse,
  onPress,
}: {
  readonly box: PixelBox;
  readonly handles: HandleProps | undefined;
  readonly coarse: boolean;
  readonly onPress: (ev: PointerEvent<SVGElement>) => void;
}): JSX.Element {
  return (
    <>
      <rect
        className={classNames("select-box", coarse && "touch-box")}
        x={box.x0}
        y={box.y0}
        width={box.x1 - box.x0}
        height={box.y1 - box.y0}
        onPointerDown={coarse ? onPress : undefined}
      />
      {handles !== undefined && (
        <Handles
          e={handles.e}
          down={handles.down}
          box={handles.box}
          coarse={coarse}
          onStart={handles.onStart}
        />
      )}
    </>
  );
}

/** The element ends, when `marks` are shown, and the center line's drop zone while it is a target. */
function CanvasMarks({
  marks,
  board,
  view,
  draft,
  zoneMid,
}: {
  readonly marks: boolean;
  readonly board: BoardLayout;
  readonly view: Viewport;
  readonly draft: Draft | undefined;
  readonly zoneMid: number;
}): JSX.Element {
  const ends = useMemo(() => boardEnds(board).map((p) => toScreen(view.frame, p)), [board, view]);
  return (
    <>
      {marks &&
        ends.map(([x, y], k) => (
          <circle key={k} className="element-end" cx={x} cy={y} r={SCREEN_LAYOUT.endRadius} />
        ))}
      {draft?.kind === "center" && (
        <rect
          className="center-target"
          x={toScreen(view.frame, [zoneMid - draft.width / 2, 0])[0]}
          y={0}
          width={draft.width * view.ppi}
          height={view.height}
        />
      )}
    </>
  );
}

/**
 * The selected element of the drawing, if it is drawn, with its box, and the handles on that box
 * unless which way the element grows isn't known.
 */
function useSelection(
  profile: ProfileSides,
  shown: DraftDrawing,
  pressHandle: PointerDragControls["pressHandle"],
): {
  readonly held: { readonly selection: Drawn; readonly box: PixelBox } | undefined;
  readonly handles: HandleProps | undefined;
} {
  const { left, right } = profile;
  const { drawn, draft, committed, view } = shown;
  const selection = drawn.find((x) => x.editable && x.e.id === shown.selected);
  const down = useMemo(
    () =>
      selection === undefined || draft !== undefined
        ? undefined
        : growsDown(left, right, selection.side, selection.k, committed),
    [left, right, selection, draft, committed],
  );
  const held = useMemo(
    () =>
      selection === undefined
        ? undefined
        : { selection, box: screenBox(view.frame, selection.span, SCREEN_LAYOUT.boxPad) },
    [selection, view.frame],
  );
  const handles: HandleProps | undefined =
    held === undefined || down === undefined
      ? undefined
      : {
          e: held.selection.e,
          down,
          box: held.box,
          onStart: (grip, ev): void => {
            pressHandle(held.selection, grip, ev);
          },
        };
  return { held, handles };
}

/** The drawing itself: the board, its elements and marks, pressed, dragged and dropped on. */
function ProfileCanvas({
  profile,
  selected,
  ppi,
  marks,
}: {
  readonly profile: ProfileSides;
  readonly selected: number | undefined;
  readonly ppi: number;
  readonly marks: boolean;
}): JSX.Element {
  const { dispatch } = useDesigner();
  const coarse = useCoarsePointer();
  const shown = useDraftDrawing(profile, selected, ppi, coarse);
  const { draft, committed, target, board, view, drawn, show, clear, xAt } = shown;
  const gridMarks = useMemo(() => screenGrid(view), [view]);
  const twoSided = committed.right !== undefined;
  const pointer = usePointerDrag({ profile, twoSided, ppi, target, xAt, draft, show, clear });
  const { held, handles } = useSelection(profile, shown, pointer.pressHandle);
  const dropRef = useDropZone(shown.zone);
  const svgRef = useCallback(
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
  return (
    <svg
      width={view.width}
      height={view.height}
      data-drop="drawing"
      ref={svgRef}
      role="img"
      aria-label={`Molding profile: ${describeProfile(profile).title.name}`}
      onPointerDown={(ev) => {
        if (pointer.pressing) ev.currentTarget.setPointerCapture(ev.pointerId);
        else if (ev.button === 0) dispatch({ type: "deselect" });
      }}
      onPointerMove={pointer.onPointerMove}
      onPointerUp={pointer.onPointerUp}
      onPointerCancel={pointer.onPointerCancel}
    >
      <Board
        view={view}
        lines={gridMarks.lines}
        labels={gridMarks.labels}
        board={board}
        empty={shown.shown.left.length === 0}
        chord={marks}
      />
      <ElementLayer
        drawn={drawn}
        frame={view.frame}
        marks={marks}
        selected={shown.selected}
        coarse={coarse}
        onPress={pointer.pressElement}
      />
      <CanvasMarks marks={marks} board={board} view={view} draft={draft} zoneMid={target.zoneMid} />
      {held !== undefined && (
        <SelectionBox
          box={held.box}
          handles={handles}
          coarse={coarse}
          onPress={(ev) => {
            pointer.pressElement(held.selection, ev);
          }}
        />
      )}
    </svg>
  );
}

/**
 * The profile on a 1⁄16″ grid, with the right side of a two-sided profile on the
 * board's right edge. Click an element to select it; drag it sideways to move it along its side,
 * or up and down to set its step; drag the selected element's handles to resize it; drop a palette
 * element or card onto the profile to place it. A mirrored right side is drawn but not pressed.
 * While an element is moved or dropped, the drawing shows the profile rebuilt with it in place;
 * nothing changes until it is let go. `summary` is shown above the drawing, and the profile's
 * name labels it.
 */
export function ProfileDrawing({
  profile,
  selected,
  ppi,
  actions,
  summary,
}: ProfileDrawingProps): JSX.Element {
  const { dispatch } = useDesigner();
  const [marks, setMarks] = useState(true);
  return (
    <section className="dtaw-panel drawing" aria-label="Profile">
      <DrawingBar
        actions={actions}
        ppi={ppi}
        onZoom={(next) => {
          dispatch({ type: "zoom", ppi: next });
        }}
        marks={marks}
        onMarks={setMarks}
        printable={profile.left.length > 0}
      />
      {summary}
      <div className="canvas">
        <ProfileCanvas profile={profile} selected={selected} ppi={ppi} marks={marks} />
      </div>
      <p className="legend">Viewed from the rear of the plane, board edge on the left.</p>
    </section>
  );
}
