import type { ElementType } from "../../core/elementType";
import { createElement } from "../../core/element";
import { elementShape } from "../../core/geometry/elements";
import { bounds } from "../../core/geometry/primitives";
import { pathData } from "../../core/geometry/svgPath";

/** A palette icon's layout: its box and the room the shape is fitted to, and its size shown. */
export const ICON_LAYOUT = {
  /** The icon box, in viewBox units. */
  width: 56,
  height: 28,
  /** The room in the middle of the box that the shape is fitted to. */
  fitWidth: 48,
  fitHeight: 20,
  /** The icon's size on the page, in pixels. */
  shownWidth: 34,
  shownHeight: 21,
} as const;

/** Path data for a palette icon: the type's default shape, fitted to the middle of its box. */
export function iconPath(type: ElementType): string {
  const prims = elementShape(createElement({ type }, 0), undefined);
  const b = bounds(prims, [[0, 0]]);
  const w = b.maxX - b.minX;
  const h = b.maxY - b.minY || 1;
  const s = Math.min(ICON_LAYOUT.fitWidth / w, ICON_LAYOUT.fitHeight / h);
  return pathData(
    {
      scale: s,
      ox: ICON_LAYOUT.width / 2 - (w * s) / 2 - b.minX * s,
      oy: ICON_LAYOUT.height / 2 + (h * s) / 2 + b.minY * s,
    },
    prims,
    [0, 0],
  );
}
