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

function title(g: HandleGrip, coarse: boolean, cornered: boolean): string {
  if (g.sx !== 0 && g.sy !== 0) {
    return "Drag out to enlarge or in to shrink, keeping the proportions";
  }
  const change = `Drag out or in to change the ${g.sx !== 0 ? "width" : "height"}`;
  if (!coarse) return `${change}; hold Shift or ⌘ to keep the proportions`;
  return cornered ? `${change}; drag the corner to keep the proportions` : change;
}

/** What a press on a handle takes hold of: a side or corner that resizes, or the step. */
export type HandleHold =
  { readonly kind: "resize"; readonly grip: HandleGrip } | { readonly kind: "step" };

/**
 * What the {@link Handles} of the selected element are drawn for, whether it has a step to set,
 * and what a press on one does.
 */
export interface HandleProps {
  readonly e: ProfileElement;
  readonly down: boolean | undefined;
  readonly box: PixelBox;
  readonly stepped: boolean;
  readonly onStart: (hold: HandleHold, ev: PointerEvent<SVGElement>) => void;
}

type Point = readonly [number, number];

function onEdge(g: HandleGrip, box: PixelBox): Point {
  const x = g.sx === 1 ? box.x1 : (box.x0 + box.x1) / 2;
  const y = g.sy === -1 ? box.y0 : g.sy === 1 ? box.y1 : (box.y0 + box.y1) / 2;
  return [x, y];
}

/**
 * The height of a knob beside `box`: halfway up, or kept clear of a knob below or above the box
 * (`corner` 1 or −1), however small the box.
 */
function besideY(box: PixelBox, corner: HandleGrip["sy"]): number {
  const r = SCREEN_LAYOUT.touchKnobSize / 2;
  const mid = (box.y0 + box.y1) / 2;
  return corner === 1 ? Math.min(mid, box.y1 - r) : corner === -1 ? Math.max(mid, box.y0 + r) : mid;
}

/**
 * A knob's center, just outside `box` in the direction of `g`. With a corner knob below or above
 * (`corner` 1 or −1), the side and the top or bottom knobs keep clear of it, however small the box.
 */
function outside(g: HandleGrip, box: PixelBox, corner: HandleGrip["sy"]): Point {
  const r = SCREEN_LAYOUT.touchKnobSize / 2;
  const reach = SCREEN_LAYOUT.touchKnobGap + r;
  if (g.sy === 0) return [box.x1 + reach, besideY(box, corner)];
  const y = g.sy === 1 ? box.y1 + reach : box.y0 - reach;
  return [g.sx === 1 ? box.x1 + reach : Math.min((box.x0 + box.x1) / 2, box.x1 - r), y];
}

/**
 * The step handle on the left of the selected element's box, dragged up or down to raise or drop
 * the element: a small round handle on the box's edge, or for a `coarse` pointer a knob as big as
 * the resize knobs, just outside the box and clear of a knob below or above it (`corner`).
 */
function StepHandle({
  box,
  corner,
  coarse,
  onStart,
}: {
  readonly box: PixelBox;
  readonly corner: HandleGrip["sy"];
  readonly coarse: boolean;
  readonly onStart: HandleProps["onStart"];
}): JSX.Element {
  const { touchKnobSize, touchKnobGap, handleSize } = SCREEN_LAYOUT;
  return (
    <circle
      className={coarse ? "handle knob handle-step" : "handle handle-step"}
      cx={coarse ? box.x0 - touchKnobGap - touchKnobSize / 2 : box.x0}
      cy={coarse ? besideY(box, corner) : (box.y0 + box.y1) / 2}
      r={(coarse ? touchKnobSize : handleSize) / 2}
      onPointerDown={(ev) => {
        onStart({ kind: "step" }, ev);
      }}
    >
      <title>Drag up or down to raise or drop the element</title>
    </circle>
  );
}

/**
 * Handles on the sides of the selected element's box that move when it grows: the right, and for
 * an element with a height (not a fillet, nor an astragal, whose `h` is its fillet width) the
 * bottom, or the top when it grows upward (`down` false), and the corner between them; only the
 * right when which way it grows isn't known (`down` undefined). Dragging a handle away from the
 * box grows the element, toward it shrinks it. A `stepped` element also has a step handle on the
 * left. For a `coarse` pointer each handle is a round knob a finger can press, just outside the
 * box so it never covers the element, and its tooltip names no keys, as the corner alone keeps the
 * proportions.
 */
export function Handles({
  e,
  down,
  box,
  stepped,
  coarse,
  onStart,
}: HandleProps & { readonly coarse: boolean }): JSX.Element {
  const all = grips(e, down);
  const corner = all.find((g) => g.sy !== 0)?.sy ?? 0;
  const size = SCREEN_LAYOUT.handleSize;
  return (
    <g className="handles">
      {stepped && <StepHandle box={box} corner={corner} coarse={coarse} onStart={onStart} />}
      {all.map((g) => {
        const press = (ev: PointerEvent<SVGElement>): void => {
          onStart({ kind: "resize", grip: g }, ev);
        };
        const tip = <title>{title(g, coarse, corner !== 0)}</title>;
        if (coarse) {
          const [cx, cy] = outside(g, box, corner);
          return (
            <circle
              key={name(g)}
              className={`handle knob handle-${name(g)}`}
              cx={cx}
              cy={cy}
              r={SCREEN_LAYOUT.touchKnobSize / 2}
              onPointerDown={press}
            >
              {tip}
            </circle>
          );
        }
        const [x, y] = onEdge(g, box);
        return (
          <rect
            key={name(g)}
            className={`handle handle-${name(g)}`}
            x={x - size / 2}
            y={y - size / 2}
            width={size}
            height={size}
            onPointerDown={press}
          >
            {tip}
          </rect>
        );
      })}
    </g>
  );
}
