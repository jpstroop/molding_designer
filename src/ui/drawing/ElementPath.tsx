import type { JSX } from "react";
import type { PointerEvent } from "react";
import type { Span } from "./insertion";
import type { Frame } from "../../core/geometry/svgPath";
import { toScreen } from "../../core/geometry/svgPath";
import { SCREEN_LAYOUT } from "./viewport";

/**
 * One element on the drawing: its outline, blue when selected, a wide invisible stroke to press,
 * and its label above it unless `label` is undefined. Without `onPress` it is a mirrored copy,
 * drawn lighter and not pressable.
 */
export function ElementPath({
  d,
  span,
  frame,
  label,
  selected,
  onPress,
}: {
  d: string;
  span: Span;
  frame: Frame;
  label: string | undefined;
  selected: boolean;
  onPress: ((ev: PointerEvent<SVGPathElement>) => void) | undefined;
}): JSX.Element {
  const [lx, ly] = toScreen(frame, [span.mid, span.top]);
  return (
    <g>
      <path className={selected ? "seg selected" : onPress ? "seg" : "seg mirror"} d={d} />
      {onPress !== undefined && <path className="hit" d={d} onPointerDown={onPress} />}
      {label !== undefined && (
        <text
          className={selected ? "elabel selected" : onPress ? "elabel" : "elabel mirror"}
          x={lx}
          y={ly - SCREEN_LAYOUT.elementLabelLift}
        >
          {label}
        </text>
      )}
    </g>
  );
}
