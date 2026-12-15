import type { JSX } from "react";
import type { PointerEvent } from "react";
import type { Span } from "./spans";
import type { Frame } from "../../core/geometry/svgPath";
import { toScreen } from "../../core/geometry/svgPath";
import { SCREEN_LAYOUT } from "./viewport";
import { classNames } from "../style/classNames";

/**
 * How an element is marked on the drawing: selected, lifted while it is held, or as the gap it
 * leaves while it is carried.
 */
export type ElementMark = "selected" | "lifted" | "carried";

/**
 * One element on the drawing: its outline, marked by `mark` unless it is undefined, a wide
 * invisible stroke to press, wider for a `coarse` pointer, and its label above it unless `label`
 * is undefined. Without `onPress` it is a mirrored copy, drawn lighter and not pressable.
 */
export function ElementPath({
  d,
  span,
  frame,
  label,
  mark,
  coarse,
  onPress,
}: {
  readonly d: string;
  readonly span: Span;
  readonly frame: Frame;
  readonly label: string | undefined;
  readonly mark: ElementMark | undefined;
  readonly coarse: boolean;
  readonly onPress: ((ev: PointerEvent<SVGPathElement>) => void) | undefined;
}): JSX.Element {
  const [lx, ly] = toScreen(frame, [span.mid, span.top]);
  const look = mark ?? (onPress === undefined && "mirror");
  return (
    <g>
      <path className={classNames("seg", look)} d={d} />
      {onPress !== undefined && (
        <path
          className="hit"
          d={d}
          strokeWidth={coarse ? SCREEN_LAYOUT.touchHitStroke : SCREEN_LAYOUT.hitStroke}
          onPointerDown={onPress}
        />
      )}
      {label !== undefined && (
        <text className={classNames("elabel", look)} x={lx} y={ly - SCREEN_LAYOUT.elementLabelLift}>
          {label}
        </text>
      )}
    </g>
  );
}
