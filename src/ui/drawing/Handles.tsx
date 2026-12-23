import type { JSX } from "react";
import type { PointerEvent } from "react";
import { Fragment } from "react";
import type { ProfileElement } from "../../core/element";
import { TYPE_INFO } from "../../core/elementType";
import type { Point } from "../../core/geometry/primitives";
import { classNames } from "../style/classNames";
import type { PixelBox } from "./spans";
import { SCREEN_LAYOUT } from "./screenLayout";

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
 * What the handles of the selected element are drawn for: the element, which way it grows, its
 * box, and whether it has a step to set.
 */
export interface HandleSite {
  readonly e: ProfileElement;
  readonly down: boolean | undefined;
  readonly box: PixelBox;
  readonly stepped: boolean;
}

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

/** One handle as drawn: what a press on it takes hold of, its look, its center and size, and its tip. */
export interface Knob {
  readonly key: string;
  readonly hold: HandleHold;
  readonly className: string;
  readonly round: boolean;
  readonly at: Point;
  readonly size: number;
  readonly tip: string;
}

/**
 * The step handle on the left of the selected element's box, dragged up or down to raise or drop
 * the element: a small round handle on the box's edge, or for a `coarse` pointer a knob as big as
 * the resize knobs, just outside the box and clear of a knob below or above it (`corner`).
 */
function stepKnob(box: PixelBox, corner: HandleGrip["sy"], coarse: boolean): Knob {
  const { touchKnobSize, touchKnobGap, handleSize } = SCREEN_LAYOUT;
  return {
    key: "step",
    hold: { kind: "step" },
    className: coarse ? "handle knob handle-step" : "handle handle-step",
    round: true,
    at: coarse
      ? [box.x0 - touchKnobGap - touchKnobSize / 2, besideY(box, corner)]
      : [box.x0, (box.y0 + box.y1) / 2],
    size: coarse ? touchKnobSize : handleSize,
    tip: "Drag up or down to raise or drop the element",
  };
}

/**
 * The handles on the sides of the selected element's box that move when it grows: the right, and
 * for an element with a height (not a fillet, nor an astragal, whose `h` is its fillet width) the
 * bottom, or the top when it grows upward (`down` false), and the corner between them; only the
 * right when which way it grows isn't known (`down` undefined). A `stepped` element also has a
 * step handle on the left, first. For a `coarse` pointer each handle is a round knob a finger can
 * press, just outside the box so it never covers the element, and its tip names no keys, as the
 * corner alone keeps the proportions; otherwise the resize handles are small squares on the box.
 */
export function handleKnobs(
  { e, down, box, stepped }: HandleSite,
  coarse: boolean,
): ReadonlyArray<Knob> {
  const all = grips(e, down);
  const corner = all.find((g) => g.sy !== 0)?.sy ?? 0;
  const resize = all.map((g): Knob => ({
    key: name(g),
    hold: { kind: "resize", grip: g },
    className: coarse ? `handle knob handle-${name(g)}` : `handle handle-${name(g)}`,
    round: coarse,
    at: coarse ? outside(g, box, corner) : onEdge(g, box),
    size: coarse ? SCREEN_LAYOUT.touchKnobSize : SCREEN_LAYOUT.handleSize,
    tip: title(g, coarse, corner !== 0),
  }));
  return stepped ? [stepKnob(box, corner, coarse), ...resize] : resize;
}

/** True when the board face has stopped every one of the `stopped` fields that `hold` drags. */
function holdStopped(hold: HandleHold, stopped: ReadonlyArray<string>): boolean {
  if (hold.kind === "step") return stopped.includes("step");
  const { sx, sy } = hold.grip;
  return (sx === 0 || stopped.includes("w")) && (sy === 0 || stopped.includes("h"));
}

const STOPPED_TIP = "Stopped at the board face";

/** A handle's shape, round or square, in the look `className` gives it. */
function KnobShape({
  knob: { round, at, size, tip },
  className,
  stopped,
  onPress,
}: {
  readonly knob: Knob;
  readonly className: string;
  readonly stopped: boolean;
  readonly onPress: (ev: PointerEvent<SVGElement>) => void;
}): JSX.Element {
  const [x, y] = at;
  const label = <title>{stopped ? STOPPED_TIP : tip}</title>;
  return round ? (
    <circle className={className} cx={x} cy={y} r={size / 2} onPointerDown={onPress}>
      {label}
    </circle>
  ) : (
    <rect
      className={className}
      x={x - size / 2}
      y={y - size / 2}
      width={size}
      height={size}
      onPointerDown={onPress}
    >
      {label}
    </rect>
  );
}

/** The {@link handleKnobs} of the selected element, and what a press on one does. */
export interface HandleProps {
  readonly knobs: ReadonlyArray<Knob>;
  readonly onStart: (hold: HandleHold, ev: PointerEvent<SVGElement>) => void;
}

/**
 * The `knobs` of the selected element, each pressed through `onStart`. Dragging a handle away from
 * the box grows the element, toward it shrinks it, and dragging the step handle up or down raises
 * or drops it. A handle whose fields are among those the board face has `stopped` is marked with a
 * bar across it, and its tip says so.
 */
export function Handles({
  knobs,
  stopped,
  onStart,
}: HandleProps & { readonly stopped: ReadonlyArray<string> }): JSX.Element {
  return (
    <g className="handles">
      {knobs.map((k) => {
        const halted = holdStopped(k.hold, stopped);
        const [x, y] = k.at;
        const reach = k.size * SCREEN_LAYOUT.stopBarReach;
        return (
          <Fragment key={k.key}>
            <KnobShape
              knob={k}
              className={classNames(k.className, halted && "stopped")}
              stopped={halted}
              onPress={(ev) => {
                onStart(k.hold, ev);
              }}
            />
            {halted && <line className="stop-bar" x1={x - reach} y1={y} x2={x + reach} y2={y} />}
          </Fragment>
        );
      })}
    </g>
  );
}
