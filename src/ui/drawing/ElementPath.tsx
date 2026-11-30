import type { JSX } from "react";
import type { PointerEvent } from "react";
import type { CutLevel } from "../../core/cutcheck/assess";
import type { Span } from "./insertion";
import type { Frame } from "../../core/geometry/svgPath";
import { toScreen } from "../../core/geometry/svgPath";

function segmentClass(selected: boolean, level: CutLevel): string {
  if (selected) return "seg selected";
  return level === "ok" ? "seg" : `seg ${level}`;
}

function labelClass(selected: boolean, level: CutLevel): string {
  if (selected) return "elabel selected";
  return level === "ok" ? "elabel" : `elabel ${level}`;
}

/**
 * One element on the drawing: its outline colored by selection and cut level, a wide invisible
 * stroke to press, and its number and code above it.
 */
export function ElementPath({
  d,
  span,
  frame,
  index,
  code,
  selected,
  level,
  onPress,
}: {
  d: string;
  span: Span;
  frame: Frame;
  index: number;
  code: string | undefined;
  selected: boolean;
  level: CutLevel;
  onPress: (ev: PointerEvent<SVGPathElement>) => void;
}): JSX.Element {
  const [lx, ly] = toScreen(frame, [span.mid, span.top]);
  return (
    <g>
      <path className={segmentClass(selected, level)} d={d} />
      <path className="hit" d={d} onPointerDown={onPress} />
      <text className={labelClass(selected, level)} x={lx} y={ly - 10}>
        {index + 1} {code}
      </text>
    </g>
  );
}
