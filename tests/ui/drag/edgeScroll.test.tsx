import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Scroller } from "../../../src/ui/drag/edgeScroll";
import { edgeScroll } from "../../../src/ui/drag/edgeScroll";
import { edgeStep } from "../../../src/ui/drag/edgeScroll";
import { SCREEN_LAYOUT } from "../../../src/ui/drawing/screenLayout";
import { queryRequired } from "../../support/queries";

const { edgeScrollReach: REACH, edgeScrollStep: STEP } = SCREEN_LAYOUT;

const BOX = { left: 100, top: 100, right: 500, bottom: 400 };

const MIDDLE: Scroller = {
  scrollLeft: 200,
  scrollTop: 200,
  scrollWidth: 1000,
  scrollHeight: 1000,
  clientWidth: 400,
  clientHeight: 300,
};

describe("edgeStep", () => {
  it("doesn't scroll with the pointer out of reach of every edge", () => {
    expect(edgeStep(MIDDLE, BOX, 300, 250)).toEqual({ dx: 0, dy: 0 });
    expect(edgeStep(MIDDLE, BOX, BOX.left + REACH, BOX.bottom - REACH)).toEqual({ dx: 0, dy: 0 });
  });

  it("scrolls toward the edge the pointer nears, faster the nearer it is", () => {
    const near = edgeStep(MIDDLE, BOX, BOX.left + REACH / 2, 250);
    expect(near).toEqual({ dx: -STEP / 2, dy: 0 });
    expect(edgeStep(MIDDLE, BOX, BOX.left + REACH - 1, 250).dx).toBe(-1);
    expect(edgeStep(MIDDLE, BOX, 300, BOX.bottom - 1).dy).toBe(Math.ceil(STEP * (1 - 1 / REACH)));
    expect(edgeStep(MIDDLE, BOX, BOX.right, BOX.top)).toEqual({ dx: STEP, dy: -STEP });
  });

  it("scrolls at full speed with the pointer past an edge", () => {
    expect(edgeStep(MIDDLE, BOX, BOX.left - 30, BOX.bottom + 30)).toEqual({ dx: -STEP, dy: STEP });
  });

  it("scrolls no farther than the scroller can go", () => {
    const nearlyDone = { ...MIDDLE, scrollLeft: 3, scrollTop: 698 };
    expect(edgeStep(nearlyDone, BOX, BOX.left, BOX.bottom)).toEqual({ dx: -3, dy: 2 });
    const done = { ...MIDDLE, scrollLeft: 0, scrollTop: 700 };
    expect(edgeStep(done, BOX, BOX.left, BOX.bottom)).toEqual({ dx: -0, dy: 0 });
  });

  it("takes the nearer edge of a box too small to be out of reach of both", () => {
    const narrow = { left: 0, top: 0, right: REACH, bottom: REACH };
    expect(edgeStep(MIDDLE, narrow, REACH / 4, (3 * REACH) / 4)).toEqual({
      dx: -Math.ceil((3 * STEP) / 4),
      dy: Math.ceil((3 * STEP) / 4),
    });
  });
});

interface Scrolling {
  scrollLeft: number;
  scrollTop: number;
}

/**
 * Gives `el` the sizes of a scroller, `left` and `top` scrolled, shown at `box`; setting its scroll
 * moves it, held within what it can scroll, as a browser does.
 */
function scrolling(el: Element, left: number, top: number, box = BOX): Scrolling {
  const at: Scrolling = { scrollLeft: left, scrollTop: top };
  const clamp = (v: number, max: number): number => Math.min(Math.max(v, 0), max);
  Object.defineProperties(el, {
    scrollWidth: { value: MIDDLE.scrollWidth, configurable: true },
    scrollHeight: { value: MIDDLE.scrollHeight, configurable: true },
    clientWidth: { value: MIDDLE.clientWidth, configurable: true },
    clientHeight: { value: MIDDLE.clientHeight, configurable: true },
    scrollLeft: {
      get: () => at.scrollLeft,
      set: (v: number) => {
        at.scrollLeft = clamp(v, MIDDLE.scrollWidth - MIDDLE.clientWidth);
      },
      configurable: true,
    },
    scrollTop: {
      get: () => at.scrollTop,
      set: (v: number) => {
        at.scrollTop = clamp(v, MIDDLE.scrollHeight - MIDDLE.clientHeight);
      },
      configurable: true,
    },
    getBoundingClientRect: { value: () => box, configurable: true },
  });
  return at;
}

function page(inner = "overflow-x: auto; overflow-y: auto"): {
  readonly outer: Element;
  readonly inner: Element;
  readonly hit: Element;
} {
  document.body.innerHTML = `<div id="outer" style="overflow-x: scroll; overflow-y: scroll"><div id="inner" style="${inner}"><span id="hit">x</span></div></div>`;
  return {
    outer: queryRequired(document, "#outer", Element),
    inner: queryRequired(document, "#inner", Element),
    hit: queryRequired(document, "#hit", Element),
  };
}

describe("edgeScroll", () => {
  it("scrolls each scrolling part around what is under the pointer whose edge it nears", () => {
    const { outer, inner, hit } = page();
    const out = scrolling(outer, 200, 200, { left: 0, top: 0, right: 400, bottom: 300 });
    const inn = scrolling(inner, 200, 200);
    expect(edgeScroll(hit, BOX.left, 250)).toBe(true);
    expect(inn).toEqual({ scrollLeft: 200 - STEP, scrollTop: 200 });
    expect(out).toEqual({ scrollLeft: 200, scrollTop: 200 });
    expect(edgeScroll(hit, 300, 250)).toBe(false);
  });

  it("scrolls nothing that can't scroll, or has gone as far as it can", () => {
    const { inner, hit } = page();
    expect(edgeScroll(hit, BOX.left, 250)).toBe(false);
    const inn = scrolling(inner, 0, 0);
    expect(edgeScroll(hit, BOX.left, BOX.top)).toBe(false);
    expect(inn).toEqual({ scrollLeft: 0, scrollTop: 0 });
    Object.defineProperty(inner, "scrollLeft", { get: () => 5, set: () => undefined });
    expect(edgeScroll(hit, BOX.left, 250)).toBe(false);
  });

  it("leaves alone a box that clips without scrolling, along each axis", () => {
    const hidden = page("overflow-x: hidden; overflow-y: hidden");
    const clipped = scrolling(hidden.inner, 200, 200);
    expect(edgeScroll(hidden.hit, BOX.left, BOX.top)).toBe(false);
    expect(clipped).toEqual({ scrollLeft: 200, scrollTop: 200 });
    const mixed = page("overflow-x: hidden; overflow-y: auto");
    const down = scrolling(mixed.inner, 200, 200);
    expect(edgeScroll(mixed.hit, BOX.left, BOX.top)).toBe(true);
    expect(down).toEqual({ scrollLeft: 200, scrollTop: 200 - STEP });
    const across = page("overflow-x: scroll; overflow-y: visible");
    const side = scrolling(across.inner, 200, 200);
    expect(edgeScroll(across.hit, BOX.left, BOX.top)).toBe(true);
    expect(side).toEqual({ scrollLeft: 200 - STEP, scrollTop: 200 });
  });

  it("scrolls the page near the edge of the window, and the page only once", () => {
    const view = scrolling(document.documentElement, 200, 200, BOX);
    expect(edgeScroll(document.documentElement, 5, window.innerHeight - 5)).toBe(true);
    expect(view.scrollLeft).toBeLessThan(200);
    expect(view.scrollTop).toBeGreaterThan(200);
    expect(view.scrollTop - 200).toBe(Math.ceil(STEP * (1 - 5 / REACH)));
    expect(edgeScroll(null, window.innerWidth / 2, window.innerHeight / 2)).toBe(false);
    expect(edgeScroll(document.body, window.innerWidth - 1, window.innerHeight / 2)).toBe(true);
  });
});
