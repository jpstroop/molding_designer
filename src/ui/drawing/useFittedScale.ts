import type { RefObject } from "react";
import { useLayoutEffect } from "react";
import { useRef } from "react";
import { usePhoneScreen } from "dtaw-common";
import type { BoardLayout } from "../../core/geometry/board";
import { betweenPresses } from "../events/betweenPresses";
import { useCoarsePointer } from "../events/useCoarsePointer";
import { useDesigner } from "../state/designerContext";
import type { DrawingRoom } from "./viewport";
import { fittingScale } from "./viewport";

/**
 * The room for a drawing in `canvas`: across it, and from its top down to the bottom of the window
 * with the page scrolled to the top, or to the most the canvas grows. The window's height is the
 * root element's, which leaves out scrollbars and doesn't follow a pinch.
 */
function roomIn(canvas: HTMLElement): DrawingRoom {
  const border = canvas.clientTop;
  const top = canvas.getBoundingClientRect().top + window.scrollY + border;
  const below = document.documentElement.clientHeight - top - border;
  const most = Number.parseFloat(getComputedStyle(canvas).maxHeight);
  return {
    width: canvas.clientWidth,
    height: Number.isNaN(most) ? below : Math.min(below, most),
  };
}

/**
 * A ref for the drawing's scrolling canvas that fits the scale to the room for `board`, at its
 * {@link fittingScale}, when the canvas is first laid out and again whenever the window changes
 * size, once any press or drag is over. The scale doesn't change by itself as the profile grows
 * or shrinks, nor once the scale slider or a pinch has set it. On a phone's screen only the width counts.
 */
export function useFittedScale(
  board: Pick<BoardLayout, "width" | "depth" | "endY" | "rise">,
): RefObject<HTMLDivElement | null> {
  const { dispatch } = useDesigner();
  const coarse = useCoarsePointer();
  const phone = usePhoneScreen();
  const canvas = useRef<HTMLDivElement>(null);
  const latest = useRef({ board, coarse, phone });
  useLayoutEffect(() => {
    latest.current = { board, coarse, phone };
  });
  useLayoutEffect(() => {
    const fit = (): void => {
      if (canvas.current === null || canvas.current.clientWidth === 0) return;
      const now = latest.current;
      const room = roomIn(canvas.current);
      const ppi = fittingScale(now.board, now.phone ? { ...room, height: 0 } : room, now.coarse);
      dispatch({ type: "fit", ppi });
    };
    fit();
    const refit = betweenPresses(fit);
    window.addEventListener("resize", refit.request);
    return (): void => {
      window.removeEventListener("resize", refit.request);
      refit.stop();
    };
  }, [dispatch]);
  return canvas;
}
