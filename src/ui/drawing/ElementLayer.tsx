import type { JSX } from "react";
import type { PointerEvent } from "react";
import type { Frame } from "../../core/geometry/svgPath";
import type { Drawn } from "./drawnElements";
import type { Marked } from "./drawnElements";
import { markOf } from "./drawnElements";
import { ElementPath } from "./ElementPath";
import type { LabelPlace } from "./labelLayout";
import { screenBox } from "./spans";
import { SCREEN_LAYOUT } from "./screenLayout";

/**
 * The drawn elements: a box to press over each one that can be pressed, then each outline, with
 * its number and code where `labels` places them, in the order drawn, unless they are undefined;
 * each easier to press for a `coarse` pointer. The element whose id is `marked.selected` is
 * marked, `marked.lifted` lifted, and `marked.carried`, with any mirrored copy of it, shown as a
 * gap.
 */
export function ElementLayer({
  drawn,
  frame,
  labels,
  marked,
  coarse,
  onPress,
}: {
  readonly drawn: ReadonlyArray<Drawn>;
  readonly frame: Frame;
  readonly labels: ReadonlyArray<LabelPlace> | undefined;
  readonly marked: Marked;
  readonly coarse: boolean;
  readonly onPress: (x: Drawn, ev: PointerEvent<SVGElement>) => void;
}): JSX.Element {
  const pressable = drawn.filter((x) => x.editable);
  return (
    <>
      {pressable.map((x) => {
        const hit = screenBox(frame, x.span, 0);
        return (
          <rect
            key={`box ${x.side} ${x.e.id}`}
            className="hit-box"
            x={hit.x0}
            y={hit.y0 - SCREEN_LAYOUT.hitPad}
            width={hit.x1 - hit.x0}
            height={hit.y1 - hit.y0 + 2 * SCREEN_LAYOUT.hitPad}
            onPointerDown={(ev) => {
              onPress(x, ev);
            }}
          />
        );
      })}
      {drawn.map((x, k) => {
        const place = labels?.[k];
        return (
          <ElementPath
            key={`${x.side} ${x.editable ? "" : "mirror "}${x.e.id}`}
            d={x.d}
            label={place === undefined ? undefined : { text: x.label, place }}
            mark={markOf(x, marked)}
            coarse={coarse}
            onPress={
              x.editable
                ? (ev): void => {
                    onPress(x, ev);
                  }
                : undefined
            }
          />
        );
      })}
    </>
  );
}
