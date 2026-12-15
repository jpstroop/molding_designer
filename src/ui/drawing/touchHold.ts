/** What a press on the drawing can land on to select, drag or resize an element. */
export const PRESSABLE = ".hit, .hit-box, .handle, .handle-reach";

function holdTouch(ev: TouchEvent): void {
  if (ev.target instanceof Element && ev.target.closest(PRESSABLE) !== null) ev.preventDefault();
}

/**
 * Keeps a touch that starts on an element or handle of `svg` for its drag, so the browser doesn't
 * scroll, zoom or select with it; a touch elsewhere on the drawing still pans the canvas. The
 * listener can't be passive, as React's are, so it is added here; the cleanup removes it.
 */
export function holdTouches(svg: SVGSVGElement | null): (() => void) | undefined {
  if (svg === null) return undefined;
  svg.addEventListener("touchstart", holdTouch, { passive: false });
  return () => {
    svg.removeEventListener("touchstart", holdTouch);
  };
}
