import { createElement } from "../../core/element";
import type { ElementType } from "../../core/elementType";
import { elementShape } from "../../core/geometry/elements";
import type { Point } from "../../core/geometry/primitives";
import type { Frame } from "../../core/geometry/svgPath";
import { runData } from "../../core/geometry/svgPath";
import type { Outline } from "../drag/dragGhost";
import type { Drawn } from "./drawnElements";
import type { Span } from "./spans";
import { screenBox } from "./spans";
import { spanOf } from "./spans";
import { SCREEN_LAYOUT } from "./screenLayout";

function outlineOf(d: string, frame: Frame, span: Span, hold: Point | undefined): Outline {
  const box = screenBox(frame, span, SCREEN_LAYOUT.boxPad);
  return { d, box, hold: hold ?? [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2] };
}

/**
 * The outline of `x` as drawn in `frame`, in its box padded as the selection box is, so even a
 * flat element has room to be drawn, held at `hold` in the drawing's pixels, or at its middle
 * when `hold` is undefined.
 */
export function drawnOutline(
  x: Pick<Drawn, "d" | "span">,
  frame: Frame,
  hold: Point | undefined,
): Outline {
  return outlineOf(x.d, frame, x.span, hold);
}

/** The outline of a new element of `type` at `ppi` pixels an inch, held at its middle. */
export function newOutline(type: ElementType, ppi: number): Outline {
  const frame: Frame = { scale: ppi, ox: 0, oy: 0 };
  const shape = elementShape(createElement({ type }, 0), undefined);
  return outlineOf(runData(frame, shape), frame, spanOf(shape), undefined);
}
