import type { Point } from "../../core/geometry/primitives";
import type { PixelBox } from "../drawing/spans";

/**
 * An element's outline as it is carried over the page, at the drawing's scale: its path data and
 * the box around it, in pixels, and the point of it that is held under the pointer.
 */
export interface Outline {
  readonly d: string;
  readonly box: PixelBox;
  readonly hold: Point;
}

/** A copy of what is dragged that follows the pointer, held where it was grabbed. */
export interface DragGhost {
  readonly moveTo: (clientX: number, clientY: number) => void;
  /** Shows `outline` in place of the copy, or the copy again when it is undefined. */
  readonly wear: (outline: Outline | undefined) => void;
  readonly remove: () => void;
}

const SVG = "http://www.w3.org/2000/svg";

function sameOutline(a: Outline | undefined, b: Outline | undefined): boolean {
  if (a === b) return true;
  if (a === undefined || b === undefined) return false;
  return a.d === b.d && a.hold[0] === b.hold[0] && a.hold[1] === b.hold[1];
}

function outlineSvg(o: Outline): SVGSVGElement {
  const { x0, y0, x1, y1 } = o.box;
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("width", `${x1 - x0}`);
  svg.setAttribute("height", `${y1 - y0}`);
  svg.setAttribute("viewBox", `${x0} ${y0} ${x1 - x0} ${y1 - y0}`);
  const path = document.createElementNS(SVG, "path");
  path.setAttribute("class", "seg lifted");
  path.setAttribute("d", o.d);
  svg.append(path);
  return svg;
}

/**
 * A ghost of `of`, grabbed at (`grabX`, `grabY`), placed beside it so it keeps its styles, or of
 * `outline` when one is given. It is hidden from assistive technology, carries none of the ids of
 * `of`, and isn't hit by the pointer. A copy of `of` is only made when it is shown.
 */
export function dragGhost(
  of: Element,
  grabX: number,
  grabY: number,
  outline: Outline | undefined,
): DragGhost {
  const box = of.getBoundingClientRect();
  const ghost = document.createElement("div");
  ghost.className = "drag-ghost";
  ghost.setAttribute("aria-hidden", "true");
  let worn = outline;
  let dx = 0;
  let dy = 0;
  let at: Point = [grabX, grabY];
  const place = (): void => {
    ghost.style.transform = `translate(${at[0] - dx}px, ${at[1] - dy}px)`;
  };
  const copy = (): void => {
    ghost.classList.remove("outline");
    ghost.style.width = `${box.width}px`;
    ghost.replaceChildren(of.cloneNode(true));
    for (const el of ghost.querySelectorAll("[id]")) el.removeAttribute("id");
    dx = grabX - box.left;
    dy = grabY - box.top;
  };
  const wear = (o: Outline): void => {
    ghost.classList.add("outline");
    ghost.style.width = "";
    ghost.replaceChildren(outlineSvg(o));
    dx = o.hold[0] - o.box.x0;
    dy = o.hold[1] - o.box.y0;
  };
  if (outline === undefined) copy();
  else wear(outline);
  of.after(ghost);
  return {
    moveTo: (clientX, clientY): void => {
      at = [clientX, clientY];
      place();
    },
    wear: (o): void => {
      if (sameOutline(worn, o)) return;
      worn = o;
      if (o === undefined) copy();
      else wear(o);
      place();
    },
    remove: (): void => {
      ghost.remove();
    },
  };
}
