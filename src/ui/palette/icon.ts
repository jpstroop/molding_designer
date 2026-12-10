import type { ElementType } from "../../core/element";
import { createElement } from "../../core/element";
import { elementShape } from "../../core/geometry/elements";
import { bounds } from "../../core/geometry/primitives";
import { pathData } from "../../core/geometry/svgPath";

/** The icon box's width, in viewBox units. */
export const ICON_WIDTH = 56;
/** The icon box's height, in viewBox units. */
export const ICON_HEIGHT = 28;

/** Path data for a palette icon: the type's default shape, fitted to a 56 × 28 box. */
export function iconPath(type: ElementType): string {
  const prims = elementShape(createElement({ type }, 0), undefined);
  const b = bounds(prims, [[0, 0]]);
  const w = b.maxX - b.minX;
  const h = b.maxY - b.minY || 1;
  const s = Math.min(48 / w, 20 / h);
  return pathData(
    {
      scale: s,
      ox: ICON_WIDTH / 2 - (w * s) / 2 - b.minX * s,
      oy: ICON_HEIGHT / 2 + (h * s) / 2 + b.minY * s,
    },
    prims,
    [0, 0],
  );
}
