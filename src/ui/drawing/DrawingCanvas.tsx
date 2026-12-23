import type { JSX } from "react";
import type { ReactNode } from "react";
import { usePageZoomed } from "../events/pageZoom";
import { describeProfile } from "../state/profileDescription";
import { classNames } from "../style/classNames";
import { useFittedScale } from "./useFittedScale";
import type { PinchedDrawing } from "./usePinch";
import { usePinch } from "./usePinch";
import type { Viewport } from "./viewport";

/**
 * The scrolling canvas around the drawing of `shown` in `view`, its `children`: it fits the scale
 * to the window, and two fingers on it zoom and pan the drawing, giving up the press under the
 * first of them through `giveUp`.
 */
export function DrawingCanvas({
  shown,
  view,
  giveUp,
  children,
}: {
  readonly shown: PinchedDrawing;
  readonly view: Viewport;
  readonly giveUp: () => boolean;
  readonly children: ReactNode;
}): JSX.Element {
  const canvas = useFittedScale(describeProfile(shown.profile).board);
  usePinch(canvas, view, shown, giveUp);
  const zoomed = usePageZoomed();
  return (
    <div className={classNames("canvas", zoomed && "page-zoomed")} ref={canvas}>
      {children}
    </div>
  );
}
