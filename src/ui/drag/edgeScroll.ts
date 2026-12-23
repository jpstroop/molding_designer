import { SCREEN_LAYOUT } from "../drawing/screenLayout";

/** What scrolls: how far it has scrolled, how far it can, and the box it shows on screen. */
export interface Scroller {
  readonly scrollLeft: number;
  readonly scrollTop: number;
  readonly scrollWidth: number;
  readonly scrollHeight: number;
  readonly clientWidth: number;
  readonly clientHeight: number;
}

/** A box on screen, in client pixels. */
export interface ScreenBox {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** How far a scroller scrolls in a frame, in pixels right and down. */
export interface ScrollStep {
  readonly dx: number;
  readonly dy: number;
}

const { edgeScrollReach: REACH, edgeScrollStep: STEP } = SCREEN_LAYOUT;

function toward(gap: number): number {
  return Math.ceil(STEP * (1 - Math.max(gap, 0) / REACH));
}

function axisStep(at: number, lo: number, hi: number, scrolled: number, room: number): number {
  const toLo = at - lo;
  const toHi = hi - at;
  if (toLo < REACH && toLo <= toHi) return -Math.min(toward(toLo), scrolled);
  if (toHi < REACH) return Math.min(toward(toHi), room - scrolled);
  return 0;
}

/**
 * How far `s`, shown in `box`, scrolls in a frame with the pointer at (`x`, `y`): toward an edge
 * the pointer is within reach of, faster the nearer it comes, and no farther than `s` can go.
 */
export function edgeStep(s: Scroller, box: ScreenBox, x: number, y: number): ScrollStep {
  return {
    dx: axisStep(x, box.left, box.right, s.scrollLeft, s.scrollWidth - s.clientWidth),
    dy: axisStep(y, box.top, box.bottom, s.scrollTop, s.scrollHeight - s.clientHeight),
  };
}

const USER_SCROLLS: ReadonlySet<string> = new Set(["auto", "scroll"]);

function nudge(
  el: Element,
  box: ScreenBox,
  x: number,
  y: number,
  alongX: boolean,
  alongY: boolean,
): boolean {
  const step = edgeStep(el, box, x, y);
  const dx = alongX ? step.dx : 0;
  const dy = alongY ? step.dy : 0;
  if (dx === 0 && dy === 0) return false;
  const { scrollLeft, scrollTop } = el;
  el.scrollLeft = scrollLeft + dx;
  el.scrollTop = scrollTop + dy;
  return el.scrollLeft !== scrollLeft || el.scrollTop !== scrollTop;
}

/**
 * Scrolls, for one frame of a drag with the pointer at (`x`, `y`) over `hit`, each part of the page
 * around `hit` that the user could scroll and whose edge the pointer is near, along each axis its
 * overflow is `auto` or `scroll`, and the page itself near the edge of the window. Boxes that clip
 * without scrolling are left alone. True when anything moved.
 */
export function edgeScroll(hit: Element | null, x: number, y: number): boolean {
  const page = document.documentElement;
  let scrolled = false;
  for (let el = hit; el !== null && el !== page && el !== document.body; el = el.parentElement) {
    const wide = el.scrollWidth > el.clientWidth;
    const tall = el.scrollHeight > el.clientHeight;
    if (!wide && !tall) continue;
    const { overflowX, overflowY } = getComputedStyle(el);
    const alongX = wide && USER_SCROLLS.has(overflowX);
    const alongY = tall && USER_SCROLLS.has(overflowY);
    if (alongX || alongY) {
      scrolled = nudge(el, el.getBoundingClientRect(), x, y, alongX, alongY) || scrolled;
    }
  }
  const view = { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
  return nudge(page, view, x, y, true, true) || scrolled;
}
