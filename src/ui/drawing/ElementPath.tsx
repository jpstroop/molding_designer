import type { JSX } from "react";
import type { PointerEvent } from "react";
import type { ElementMark } from "./drawnElements";
import type { LabelPlace } from "./labelLayout";
import { SCREEN_LAYOUT } from "./screenLayout";
import { classNames } from "../style/classNames";

/** An element's label as drawn: its text, and where it goes. */
export interface ElementLabel {
  readonly text: string;
  readonly place: LabelPlace;
}

/**
 * One element on the drawing: its outline, marked by `mark` unless it is undefined, a wide
 * invisible stroke to press, wider for a `coarse` pointer, and its label unless `label` is
 * undefined, with its leader line if it has one. Without `onPress` it is a mirrored copy, drawn
 * lighter and not pressable.
 */
export function ElementPath({
  d,
  label,
  mark,
  coarse,
  onPress,
}: {
  readonly d: string;
  readonly label: ElementLabel | undefined;
  readonly mark: ElementMark | undefined;
  readonly coarse: boolean;
  readonly onPress: ((ev: PointerEvent<SVGPathElement>) => void) | undefined;
}): JSX.Element {
  const look = mark ?? (onPress === undefined && "mirror");
  const lead = label?.place.lead;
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
      {lead !== undefined && (
        <line
          className={classNames("elead", look)}
          x1={lead.x1}
          y1={lead.y1}
          x2={lead.x2}
          y2={lead.y2}
        />
      )}
      {label !== undefined && (
        <text
          className={classNames("elabel", look)}
          x={label.place.at[0]}
          y={label.place.at[1]}
          fontSize={label.place.size}
        >
          {label.text}
        </text>
      )}
    </g>
  );
}
