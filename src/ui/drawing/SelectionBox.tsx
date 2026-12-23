import type { JSX } from "react";
import type { PointerEvent } from "react";
import { useMemo } from "react";
import { classNames } from "../style/classNames";
import type { ProfileSides } from "../state/profileDescription";
import type { Drawn } from "./drawnElements";
import type { HandleProps } from "./Handles";
import type { Knob } from "./Handles";
import { handleKnobs } from "./Handles";
import { Handles } from "./Handles";
import { growsDown } from "./growth";
import type { PixelBox } from "./spans";
import { screenBox } from "./spans";
import type { DraftDrawing } from "./useDraftDrawing";
import type { PointerDragControls } from "./usePointerDrag";
import { SCREEN_LAYOUT } from "./screenLayout";

/** The selected element as drawn, with the box around it. */
export interface Held {
  readonly selection: Drawn;
  readonly box: PixelBox;
}

/**
 * The box around the selected element, and its `handles` unless they are undefined, marking those
 * whose fields the board face has `stopped`. For a
 * `coarse` pointer a press anywhere in the box takes hold of the element, through `onPress`.
 */
export function SelectionBox({
  box,
  handles,
  stopped,
  coarse,
  onPress,
}: {
  readonly box: PixelBox;
  readonly handles: HandleProps | undefined;
  readonly stopped: ReadonlyArray<string>;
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
        <Handles knobs={handles.knobs} stopped={stopped} onStart={handles.onStart} />
      )}
    </>
  );
}

/**
 * The selected element of the drawing, if it is drawn and isn't being carried, with its box, and
 * the handles on that box unless which way the element grows isn't known or something is carried
 * over the drawing, and those handles as drawn for a `coarse` pointer or not. Every element but
 * the center one has a step handle.
 */
export function useSelection(
  profile: ProfileSides,
  selected: number | undefined,
  shown: DraftDrawing,
  { carrying, coarse }: { readonly carrying: boolean; readonly coarse: boolean },
  pressHandle: PointerDragControls["pressHandle"],
): {
  readonly held: Held | undefined;
  readonly handles: HandleProps | undefined;
  readonly knobs: ReadonlyArray<Knob>;
} {
  const { left, right } = profile;
  const { drawn, draft, board, view } = shown;
  const selection = carrying ? undefined : drawn.find((x) => x.editable && x.e.id === selected);
  const down = useMemo(
    () =>
      selection === undefined || draft !== undefined
        ? undefined
        : growsDown(left, right, selection.side, selection.k, board),
    [left, right, selection, draft, board],
  );
  const held = useMemo(
    (): Held | undefined =>
      selection === undefined
        ? undefined
        : { selection, box: screenBox(view.frame, selection.span, SCREEN_LAYOUT.boxPad) },
    [selection, view.frame],
  );
  const placed = useMemo(
    () =>
      held === undefined || down === undefined
        ? undefined
        : {
            e: held.selection.e,
            down,
            box: held.box,
            stepped: held.selection.side !== "center",
          },
    [held, down],
  );
  const knobs = useMemo(
    () => (placed === undefined ? [] : handleKnobs(placed, coarse)),
    [placed, coarse],
  );
  const handles: HandleProps | undefined =
    held === undefined || placed === undefined
      ? undefined
      : {
          knobs,
          onStart: (hold, ev): void => {
            pressHandle(held.selection, hold, ev);
          },
        };
  return { held, handles, knobs };
}
