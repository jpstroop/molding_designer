import type { JSX } from "react";
import type { PointerEvent } from "react";
import type { Element } from "../../core/element";
import { hasHeight } from "./resize";

const SIZE = 10;

/** A box in screen pixels. */
export interface PixelBox {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

/** Which handle is being dragged. */
export interface HandleAxis {
  readonly axis: "w" | "h";
}

/**
 * Width and height handles on the selected element's box: the width handle on its inner side (the
 * right, or the left on the mirrored right side of the board), the height handle on its bottom
 * edge, which is the edge a larger height moves.
 */
export function Handles({
  e,
  box,
  mirrored,
  onStart,
}: {
  e: Element;
  box: PixelBox;
  mirrored: boolean;
  onStart: (handle: HandleAxis, ev: PointerEvent<SVGRectElement>) => void;
}): JSX.Element {
  const midX = (box.x0 + box.x1) / 2;
  const midY = (box.y0 + box.y1) / 2;
  return (
    <g className="handles">
      <rect
        className="handle handle-w"
        x={(mirrored ? box.x0 : box.x1) - SIZE / 2}
        y={midY - SIZE / 2}
        width={SIZE}
        height={SIZE}
        onPointerDown={(ev) => {
          onStart({ axis: "w" }, ev);
        }}
      >
        <title>Drag to change the width; hold Shift or ⌘ to keep the proportions</title>
      </rect>
      {hasHeight(e) && (
        <rect
          className="handle handle-h"
          x={midX - SIZE / 2}
          y={box.y1 - SIZE / 2}
          width={SIZE}
          height={SIZE}
          onPointerDown={(ev) => {
            onStart({ axis: "h" }, ev);
          }}
        >
          <title>Drag to change the height; hold Shift or ⌘ to keep the proportions</title>
        </rect>
      )}
    </g>
  );
}
