import type { RefObject } from "react";
import { useLayoutEffect } from "react";
import { useRef } from "react";
import { flushSync } from "react-dom";
import type { Point } from "../../core/geometry/primitives";
import type { BeforePress } from "../state/designer";
import { useDesigner } from "../state/designerContext";
import type { History } from "../state/history";
import type { ProfileSides } from "../state/profileDescription";
import { pageZoomed } from "../events/pageZoom";
import type { FingerPair } from "./fingers";
import { followFingers } from "./fingers";
import { SCREEN_LAYOUT } from "./screenLayout";
import { holdTouches } from "./touchHold";
import type { Viewport } from "./viewport";
import { pixelAt } from "./viewport";
import { pointAt } from "./viewport";
import { steppedScale } from "./viewport";

/**
 * The scale once two fingers that were `from` pixels apart at `ppi` are `to` apart, on the scale
 * slider's steps and in its range: as many times larger as they are farther apart, past the least
 * change that counts.
 */
export function pinchedScale(ppi: number, from: number, to: number): number {
  const { pinchSlop, pinchLeastSpan } = SCREEN_LAYOUT;
  const [start, now] = [Math.max(from, pinchLeastSpan), Math.max(to, pinchLeastSpan)];
  const slack = Math.min(pinchSlop, Math.max(-pinchSlop, now - start));
  return steppedScale((ppi * now) / (start + slack));
}

/**
 * A pinch under way: the fingers now, the point held under them, the scale and the distance between
 * the fingers it started from, and the scale it last set.
 */
interface Pinch {
  readonly pair: FingerPair;
  readonly at: Point;
  readonly ppi: number;
  readonly span: number;
  readonly shown: number;
}

/** The top left of what `canvas` shows, in client pixels. */
function corner(canvas: HTMLElement): Point {
  const box = canvas.getBoundingClientRect();
  return [box.left + canvas.clientLeft, box.top + canvas.clientTop];
}

function startPinch(canvas: HTMLElement, view: Viewport, pair: FingerPair): Pinch {
  const [left, top] = corner(canvas);
  const at = pointAt(view, [pair.x - left + canvas.scrollLeft, pair.y - top + canvas.scrollTop]);
  return { pair, at, ppi: view.ppi, span: pair.span, shown: view.ppi };
}

/** Scrolls `canvas` to show the pinch's point under the fingers, as far as it can scroll. */
function keepUnder(canvas: HTMLElement, view: Viewport, { at, pair }: Pinch): void {
  const [left, top] = corner(canvas);
  const [x, y] = pixelAt(view, at);
  canvas.scrollLeft = x - (pair.x - left);
  canvas.scrollTop = y - (pair.y - top);
}

/** What the drawing shows, which giving up a press goes back to. */
export interface PinchedDrawing {
  readonly profile: ProfileSides;
  readonly selected: number | undefined;
  readonly history: History;
}

/**
 * Lets two fingers anywhere on the scrolling `canvas` around the drawing, shown in `view`, zoom it
 * on the scale slider's steps, as moving the slider does, and pan it, the point under the middle
 * of them staying there. The first finger's press is taken back, through `giveUp`, unless it has
 * become a drag, which goes on instead. A scale set by anything else meanwhile is pinched from there. While the page itself is zoomed in, two fingers are left
 * to the browser. One finger on an element or handle is kept for its drag.
 */
export function usePinch(
  canvas: RefObject<HTMLElement | null>,
  view: Viewport,
  { profile, selected, history }: PinchedDrawing,
  giveUp: () => boolean,
): void {
  const { dispatch, faceStop } = useDesigner();
  const now = { view, giveUp, before: { ...profile, selected, history, faceStop } };
  const latest = useRef(now);
  const before = useRef<BeforePress>(now.before);
  const pinch = useRef<Pinch | undefined>(undefined);
  useLayoutEffect(() => {
    latest.current = now;
  });
  useLayoutEffect(() => {
    if (canvas.current === null || pinch.current === undefined) return;
    keepUnder(canvas.current, view, pinch.current);
  }, [canvas, view]);
  useLayoutEffect(() => {
    const el = canvas.current;
    if (el === null) return undefined;
    const release = holdTouches(el);
    const unfollow = followFingers(el, {
      onPress: () => {
        before.current = latest.current.before;
      },
      onSecond: () => {
        if (!latest.current.giveUp()) return "drag";
        dispatch({ type: "unpress", before: before.current });
        return pageZoomed() ? "browser" : "pinch";
      },
      onPinch: (pair) => {
        pinch.current = startPinch(el, latest.current.view, pair);
      },
      onMove: (pair) => {
        const { view: shows } = latest.current;
        const last = pinch.current;
        const from = last?.shown === shows.ppi ? last : startPinch(el, shows, pair);
        const ppi = pinchedScale(from.ppi, from.span, pair.span);
        const moved = { ...from, pair, shown: ppi };
        pinch.current = moved;
        if (ppi === shows.ppi) keepUnder(el, shows, moved);
        else {
          flushSync(() => {
            dispatch({ type: "zoom", ppi });
          });
        }
      },
      onEnd: () => {
        pinch.current = undefined;
      },
    });
    return (): void => {
      release();
      unfollow();
    };
  }, [canvas, dispatch]);
}
