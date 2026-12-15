import type { JSX } from "react";
import type { PointerEvent } from "react";
import type { ProfileElement } from "../../core/element";
import { TYPE_INFO } from "../../core/elementType";
import type { PixelBox } from "./spans";
import { SCREEN_LAYOUT } from "./viewport";

/**
 * Which handle is being dragged, as the direction that is outward from the box: `sx` 1 for the
 * right side, 0 for neither; `sy` −1 for the top, 1 for the bottom, 0 for neither. A side handle
 * has one of them; a corner handle has both.
 */
export interface HandleGrip {
  readonly sx: 0 | 1;
  readonly sy: -1 | 0 | 1;
}

/**
 * How a handle drag of (dx, dy) screen pixels resizes the element: its width from a side handle,
 * its height from the top or bottom, and both in proportion from a corner, following whichever
 * way the pointer moved further. Dragging outward from the box grows the element; inward shrinks
 * it. `keepRatio` holds the proportions from a side handle too.
 */
export function gripResize(
  grip: HandleGrip,
  dx: number,
  dy: number,
  keepRatio: boolean,
): { readonly axis: "w" | "h"; readonly delta: number; readonly keepRatio: boolean } {
  const corner = grip.sx !== 0 && grip.sy !== 0;
  const alongX = grip.sy === 0 || (corner && Math.abs(dx) >= Math.abs(dy));
  return alongX
    ? { axis: "w", delta: grip.sx * dx, keepRatio: keepRatio || corner }
    : { axis: "h", delta: grip.sy * dy, keepRatio: keepRatio || corner };
}

function grips(e: ProfileElement, down: boolean | undefined): ReadonlyArray<HandleGrip> {
  const side: HandleGrip = { sx: 1, sy: 0 };
  if (down === undefined || !TYPE_INFO[e.type].hasHeight) return [side];
  const sy = down ? 1 : -1;
  return [side, { sx: 0, sy }, { sx: 1, sy }];
}

function name(g: HandleGrip): string {
  const v = g.sy === -1 ? "top" : g.sy === 1 ? "bottom" : "";
  const h = g.sx === 1 ? "right" : "";
  return v !== "" && h !== "" ? `${v}-${h}` : v + h;
}

function title(g: HandleGrip): string {
  if (g.sx !== 0 && g.sy !== 0) {
    return "Drag out to enlarge or in to shrink, keeping the proportions";
  }
  const what = g.sx !== 0 ? "width" : "height";
  return `Drag out or in to change the ${what}; hold Shift or ⌘ to keep the proportions`;
}

/** What the {@link Handles} of the selected element are drawn for, and what a press on one does. */
export interface HandleProps {
  readonly e: ProfileElement;
  readonly down: boolean | undefined;
  readonly box: PixelBox;
  readonly onStart: (grip: HandleGrip, ev: PointerEvent<SVGRectElement>) => void;
}

function squares(
  { e, down, box, onStart }: HandleProps,
  kind: "handle" | "handle-reach",
  size: number,
): ReadonlyArray<JSX.Element> {
  const xs: Readonly<Record<HandleGrip["sx"], number>> = { 0: (box.x0 + box.x1) / 2, 1: box.x1 };
  const ys: Readonly<Record<HandleGrip["sy"], number>> = {
    [-1]: box.y0,
    0: (box.y0 + box.y1) / 2,
    1: box.y1,
  };
  const tip = kind === "handle";
  return grips(e, down).map((g) => (
    <rect
      key={name(g)}
      className={`${kind} ${kind}-${name(g)}`}
      x={xs[g.sx] - size / 2}
      y={ys[g.sy] - size / 2}
      width={size}
      height={size}
      onPointerDown={(ev) => {
        onStart(g, ev);
      }}
    >
      {tip && <title>{title(g)}</title>}
    </rect>
  ));
}

/**
 * Handles on the sides of the selected element's box that move when it grows: the right, and for
 * an element with a height (not a fillet, nor an astragal, whose `h` is its fillet width) the
 * bottom, or the top when it grows upward (`down` false), and the corner between them; only the
 * right when which way it grows isn't known (`down` undefined). Dragging a handle away from the
 * box grows the element, toward it shrinks it.
 */
export function Handles(props: HandleProps): JSX.Element {
  return <g className="handles">{squares(props, "handle", SCREEN_LAYOUT.handleSize)}</g>;
}

/**
 * A wider invisible square around each of the {@link Handles}, for a finger to press. Drawn
 * beneath the elements, so a press on an element still takes hold of it and only a press beside
 * a handle reaches the handle.
 */
export function HandleReach(props: HandleProps): JSX.Element {
  return (
    <g className="handle-reaches">
      {squares(props, "handle-reach", SCREEN_LAYOUT.touchHandleReach)}
    </g>
  );
}
