import { pageZoomed } from "../events/pageZoom";

/** What a press on the drawing can land on to select, drag or resize an element. */
export const PRESSABLE = ".hit, .hit-box, .touch-box, .handle";

function holdTouch(ev: TouchEvent): void {
  if (pageZoomed()) return;
  if (ev.target instanceof Element && ev.target.closest(PRESSABLE) !== null) ev.preventDefault();
}

/**
 * Keeps a touch that starts on an element or handle of `drawing` for its drag, so the browser doesn't
 * scroll, zoom or select with it; a touch elsewhere on the drawing still pans the canvas. While
 * the page is zoomed in, the style sheet alone keeps it from scrolling, so a second finger can
 * still zoom the page out. The
 * listener can't be passive, as React's are, so it is added here; the cleanup removes it.
 */
export function holdTouches(drawing: GlobalEventHandlers): () => void {
  drawing.addEventListener("touchstart", holdTouch, { passive: false });
  return () => {
    drawing.removeEventListener("touchstart", holdTouch);
  };
}
