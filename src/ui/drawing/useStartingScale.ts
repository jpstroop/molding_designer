import { useCallback } from "react";
import { useRef } from "react";
import type { BoardLayout } from "../../core/geometry/board";
import { useDesigner } from "../state/designerContext";
import { fittingScale } from "./viewport";

/**
 * A ref for the drawing's scrolling canvas that, the first time the canvas is laid out, zooms
 * out to the largest scale at or below `ppi` on the slider's steps that fits `board` and the room
 * around it across the canvas. After that the scale is the slider's alone: it doesn't change by
 * itself as the profile grows or shrinks.
 */
export function useStartingScale(
  board: Pick<BoardLayout, "width">,
  ppi: number,
): (canvas: HTMLDivElement | null) => void {
  const { dispatch } = useDesigner();
  const started = useRef(false);
  return useCallback(
    (canvas: HTMLDivElement | null) => {
      if (canvas === null || started.current) return;
      started.current = true;
      const fit = fittingScale(board, canvas.clientWidth, ppi);
      if (fit !== ppi) dispatch({ type: "zoom", ppi: fit });
    },
    [board, ppi, dispatch],
  );
}
