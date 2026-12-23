import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { holdTouches } from "../../../src/ui/drawing/touchHold";
import { queryRequired } from "../../support/queries";
import { visualViewport } from "../../support/touches";

function drawing(): SVGSVGElement {
  document.body.innerHTML = `
    <svg>
      <rect class="board" id="board"></rect>
      <path class="hit"></path>
      <rect class="hit-box"></rect>
      <rect class="handle"><title id="tip">t</title></rect>
      <rect class="select-box touch-box"></rect>
      <circle class="handle knob"></circle>
    </svg>`;
  return queryRequired(document, "svg", SVGSVGElement);
}

function touched(target: Element): boolean {
  const ev = new TouchEvent("touchstart", { bubbles: true, cancelable: true });
  target.dispatchEvent(ev);
  return ev.defaultPrevented;
}

describe("holdTouches", () => {
  it("keeps a touch on an element or handle from scrolling, and lets one elsewhere pan", () => {
    const svg = drawing();
    holdTouches(svg);
    for (const selector of [".hit", ".hit-box", ".handle", "#tip", ".touch-box", ".knob"]) {
      expect(touched(queryRequired(svg, selector, Element))).toBe(true);
    }
    expect(touched(queryRequired(svg, "#board", Element))).toBe(false);
    expect(touched(svg)).toBe(false);
  });

  it("leaves touches to the browser while the page is zoomed in, so it can zoom out", () => {
    const page = visualViewport(2);
    const svg = drawing();
    holdTouches(svg);
    expect(touched(queryRequired(svg, ".hit", Element))).toBe(false);
    page.zoom(1);
    expect(touched(queryRequired(svg, ".hit", Element))).toBe(true);
  });

  it("stops holding touches once cleaned up", () => {
    const svg = drawing();
    holdTouches(svg)();
    expect(touched(queryRequired(svg, ".hit", Element))).toBe(false);
  });

  it("lets a touch on text that isn't an element through", () => {
    const svg = drawing();
    holdTouches(svg);
    const text = svg.appendChild(document.createTextNode("x"));
    const ev = new TouchEvent("touchstart", { bubbles: true, cancelable: true });
    text.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(false);
  });
});
