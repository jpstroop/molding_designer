import type { JSX } from "react";
import type { PointerEvent } from "react";
import type { Span } from "./spans";
import type { Frame } from "../../core/geometry/svgPath";
import { toScreen } from "../../core/geometry/svgPath";
import { SCREEN_LAYOUT } from "./viewport";
import { classNames } from "../style/classNames";

/**
 * One element on the drawing: its outline, blue when selected, a wide invisible stroke to press,
 * wider for a `coarse` pointer, and its label above it unless `label` is undefined. Without
 * `onPress` it is a mirrored copy, drawn lighter and not pressable.
 */
export function ElementPath({
  d,
  span,
  frame,
  label,
  selected,
  coarse,
  onPress,
}: {
  readonly d: string;
  readonly span: Span;
  readonly frame: Frame;
  readonly label: string | undefined;
  readonly selected: boolean;
  readonly coarse: boolean;
  readonly onPress: ((ev: PointerEvent<SVGPathElement>) => void) | undefined;
}): JSX.Element {
  const [lx, ly] = toScreen(frame, [span.mid, span.top]);
  const mark = selected ? "selected" : onPress === undefined && "mirror";
  return (
    <g>
      <path className={classNames("seg", mark)} d={d} />
      {onPress !== undefined && (
        <path
          className="hit"
          d={d}
          strokeWidth={coarse ? SCREEN_LAYOUT.touchHitStroke : SCREEN_LAYOUT.hitStroke}
          onPointerDown={onPress}
        />
      )}
      {label !== undefined && (
        <text className={classNames("elabel", mark)} x={lx} y={ly - SCREEN_LAYOUT.elementLabelLift}>
          {label}
        </text>
      )}
    </g>
  );
}
