import type { JSX } from "react";
import type { PointerEvent } from "react";
import type { Span } from "./insertion";
import type { Frame } from "../../core/geometry/svgPath";
import { toScreen } from "../../core/geometry/svgPath";

/**
 * One element on the drawing: its outline, blue when selected, a wide invisible
 * stroke to press, and its number and code above it.
 */
export function ElementPath({
  d,
  span,
  frame,
  index,
  code,
  selected,
  onPress,
}: {
  d: string;
  span: Span;
  frame: Frame;
  index: number;
  code: string | undefined;
  selected: boolean;
  onPress: (ev: PointerEvent<SVGPathElement>) => void;
}): JSX.Element {
  const [lx, ly] = toScreen(frame, [span.mid, span.top]);
  return (
    <g>
      <path className={selected ? "seg selected" : "seg"} d={d} />
      <path className="hit" d={d} onPointerDown={onPress} />
      <text className={selected ? "elabel selected" : "elabel"} x={lx} y={ly - 10}>
        {index + 1} {code}
      </text>
    </g>
  );
}
