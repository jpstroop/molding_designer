import type { JSX } from "react";
import type { PointerEvent } from "react";
import type { Element } from "../../core/element";
import type { HeightDirection } from "./resize";
import { heightDirection } from "./resize";

const SIZE = 10;

/** A box in screen pixels. */
export interface PixelBox {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

/** Which handle is being dragged, and which way makes it larger on screen. */
export type HandleAxis =
  { readonly axis: "w" } | { readonly axis: "h"; readonly dir: HeightDirection };

/**
 * Width and height handles on the selected element's box: the width handle on its inner (right)
 * side, the height handle on its top or bottom, whichever way its height grows.
 */
export function Handles({
  e,
  box,
  onStart,
}: {
  e: Element;
  box: PixelBox;
  onStart: (handle: HandleAxis, ev: PointerEvent<SVGRectElement>) => void;
}): JSX.Element {
  const dir = heightDirection(e);
  const midX = (box.x0 + box.x1) / 2;
  const midY = (box.y0 + box.y1) / 2;
  return (
    <g className="handles">
      <rect
        className="handle handle-w"
        x={box.x1 - SIZE / 2}
        y={midY - SIZE / 2}
        width={SIZE}
        height={SIZE}
        onPointerDown={(ev) => {
          onStart({ axis: "w" }, ev);
        }}
      >
        <title>Drag to change the width; hold Shift or ⌘ to keep the proportions</title>
      </rect>
      {dir !== undefined && (
        <rect
          className="handle handle-h"
          x={midX - SIZE / 2}
          y={(dir === "down" ? box.y1 : box.y0) - SIZE / 2}
          width={SIZE}
          height={SIZE}
          onPointerDown={(ev) => {
            onStart({ axis: "h", dir }, ev);
          }}
        >
          <title>Drag to change the height; hold Shift or ⌘ to keep the proportions</title>
        </rect>
      )}
    </g>
  );
}
