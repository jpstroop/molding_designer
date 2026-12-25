import { act } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { mediaQuery } from "dtaw-common/testing";
import { createElements } from "../../../src/core/element";
import { ZOOM } from "../../../src/ui/drawing/viewport";
import { COARSE_POINTER } from "../../../src/ui/events/useCoarsePointer";
import { START } from "../../../src/ui/state/sample";
import { adjusting } from "../../support/designer";
import { letGo } from "../../support/dragging";
import { moveOver } from "../../support/dragging";
import { press } from "../../support/dragging";
import { ghostPath } from "../../support/profileDrawing";
import { handleAt } from "../../support/profileDrawing";
import { px } from "../../support/profileDrawing";
import { setup } from "../../support/profileDrawing";
import { queryEvery } from "../../support/queries";
import { queryRequired } from "../../support/queries";

describe("ProfileDrawing steps and handles", () => {
  it("sets the step from the step handle, never by dragging the element up or down", () => {
    const { dispatch, svg, hit } = setup();
    press(hit(1), "mouse", px(0.5), 200);
    moveOver(svg, px(0.5) + 1, 170);
    letGo();
    expect(dispatch).not.toHaveBeenCalledWith(expect.objectContaining({ type: "adjust" }));
    const step = queryRequired(svg, "circle.handle-step", SVGElement);
    fireEvent.pointerDown(step, { button: 0, clientX: 100, clientY: 200 });
    expect(dispatch).toHaveBeenLastCalledWith({ type: "checkpoint" });
    fireEvent.pointerMove(svg, { clientX: 101, clientY: 175 });
    const stepped = adjusting(2, { step: 0.1875 });
    expect(dispatch).toHaveBeenLastCalledWith(stepped);
    fireEvent.pointerUp(svg);
    fireEvent.pointerMove(svg, { clientX: 101, clientY: 150 });
    expect(dispatch).toHaveBeenLastCalledWith(stepped);
  });

  it("starts a new undo step when a handle is pressed", () => {
    const { dispatch, svg } = setup();
    fireEvent.pointerDown(handleAt(svg, "right"), { button: 0 });
    expect(dispatch).toHaveBeenLastCalledWith({ type: "checkpoint" });
  });

  it("gives the selected element handles only on the sides that move", () => {
    const { svg } = setup();
    expect([...svg.querySelectorAll("rect.handle")].map((r) => r.getAttribute("class"))).toEqual([
      "handle handle-right",
      "handle handle-bottom",
      "handle handle-bottom-right",
    ]);
  });

  it("makes elements and handles easier to press for a coarse pointer", () => {
    mediaQuery(COARSE_POINTER, true);
    const { dispatch, svg, hits } = setup();
    expect(new Set(hits().map((h) => h.getAttribute("stroke-width")))).toEqual(new Set(["32"]));
    expect(svg.querySelector("rect.handle")).toBeNull();
    expect(queryEvery(svg, "circle.knob", SVGElement)).toHaveLength(4);
    expect(svg.querySelector("circle.knob.handle-step")).not.toBeNull();
    const knob = queryRequired(svg, "circle.handle-right", SVGElement);
    const ev = new TouchEvent("touchstart", { bubbles: true, cancelable: true });
    knob.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
    fireEvent.pointerDown(knob, { button: 0, clientX: 0, clientY: 0 });
    expect(dispatch).toHaveBeenLastCalledWith({ type: "checkpoint" });
    fireEvent.pointerMove(svg, { clientX: 25, clientY: 0 });
    expect(dispatch).toHaveBeenLastCalledWith(adjusting(2, { w: 1 }));
  });

  it("draws the knobs on top of the box, and the box on top of the elements", () => {
    mediaQuery(COARSE_POINTER, true);
    const { svg, hit } = setup({ selected: START[2]?.id });
    const box = queryRequired(svg, "rect.select-box", SVGElement);
    const knob = queryRequired(svg, "circle.handle-right", SVGElement);
    const after = (a: Element, b: Element): boolean =>
      (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_PRECEDING) !== 0;
    for (const below of [hit(0), hit(1), hit(2), ...queryEvery(svg, "rect.hit-box", SVGElement)]) {
      expect(after(box, below)).toBe(true);
    }
    expect(after(knob, box)).toBe(true);
    expect(Number(knob.getAttribute("cx")) - Number(knob.getAttribute("r"))).toBeGreaterThan(
      Number(box.getAttribute("x")) + Number(box.getAttribute("width")),
    );
  });

  it("carries a selected narrow fillet from anywhere in its box for a coarse pointer", () => {
    mediaQuery(COARSE_POINTER, true);
    const { dispatch, svg } = setup({ selected: START[2]?.id });
    const box = queryRequired(svg, "rect.select-box", SVGElement);
    expect(box.getAttribute("class")).toBe("select-box touch-box");
    const ev = new TouchEvent("touchstart", { bubbles: true, cancelable: true });
    box.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
    press(box, "touch", px(0.1), 200);
    expect(dispatch).toHaveBeenLastCalledWith({ type: "select", id: 3 });
    moveOver(svg, px(0.1) + 6, 200);
    expect(document.querySelector(".drag-ghost")).toBeNull();
    moveOver(svg, px(2), 200);
    expect(ghostPath()).not.toBeUndefined();
    letGo();
    expect(dispatch).toHaveBeenLastCalledWith({ type: "place", side: "left", from: 2, slot: 0 });
  });

  it("steps a selected element from its knob for a coarse pointer", () => {
    mediaQuery(COARSE_POINTER, true);
    const { dispatch, svg } = setup({ selected: START[2]?.id });
    const knob = queryRequired(svg, "circle.knob.handle-step", SVGElement);
    fireEvent.pointerDown(knob, { button: 0, clientX: 100, clientY: 200 });
    fireEvent.pointerMove(svg, { clientX: 104, clientY: 170 });
    expect(dispatch).toHaveBeenLastCalledWith(adjusting(3, { step: 0.25 }));
  });

  it("keeps the step knob of an element at the board edge inside the drawing at the least scale", () => {
    mediaQuery(COARSE_POINTER, true);
    const { svg } = setup({ selected: START[2]?.id, ppi: ZOOM.min });
    const knob = queryRequired(svg, "circle.knob.handle-step", SVGElement);
    expect(Number(knob.getAttribute("cx")) - Number(knob.getAttribute("r"))).toBeGreaterThanOrEqual(
      0,
    );
  });

  it("keeps the small handles on the box for a mouse or pen, and the box unpressed", () => {
    const media = mediaQuery(COARSE_POINTER, true);
    const { dispatch, svg } = setup();
    expect(svg.querySelector("circle.knob")).not.toBeNull();
    act(() => {
      media.change(false);
    });
    expect(svg.querySelector("circle.knob")).toBeNull();
    expect(queryEvery(svg, "rect.handle", SVGElement)).toHaveLength(3);
    const box = queryRequired(svg, "rect.select-box", SVGElement);
    expect(box.getAttribute("class")).toBe("select-box");
    fireEvent.pointerDown(box, { button: 0 });
    expect(dispatch).toHaveBeenLastCalledWith({ type: "deselect" });
  });

  it("resizes with a side handle, keeping proportions with Shift or ⌘", () => {
    const { dispatch, svg } = setup();
    fireEvent.pointerDown(handleAt(svg, "right"), {
      button: 0,
      clientX: 0,
      clientY: 0,
    });
    fireEvent.pointerMove(svg, { clientX: 25, clientY: 0 });
    expect(dispatch).toHaveBeenLastCalledWith(adjusting(2, { w: 1 }));
    const both = adjusting(2, { w: 1, h: 0.6875 });
    fireEvent.pointerMove(svg, { clientX: 25, clientY: 0, shiftKey: true });
    expect(dispatch).toHaveBeenLastCalledWith(both);
    fireEvent.pointerMove(svg, { clientX: 25, clientY: 0, metaKey: true });
    expect(dispatch).toHaveBeenLastCalledWith(both);
  });

  it("grows in proportion from the corner handle", () => {
    const { dispatch, svg } = setup();
    fireEvent.pointerDown(handleAt(svg, "bottom-right"), {
      button: 0,
      clientX: 0,
      clientY: 0,
    });
    fireEvent.pointerMove(svg, { clientX: 25, clientY: 5 });
    expect(dispatch).toHaveBeenLastCalledWith(adjusting(2, { w: 1, h: 0.6875 }));
  });

  it("grows a rise when its bottom handle is dragged down", () => {
    const { dispatch, svg } = setup();
    fireEvent.pointerDown(handleAt(svg, "bottom"), {
      button: 0,
      clientX: 0,
      clientY: 0,
    });
    fireEvent.pointerMove(svg, { clientX: 0, clientY: 25 });
    expect(dispatch).toHaveBeenLastCalledWith(adjusting(2, { h: 0.75 }));
  });

  it("grows a depth downward", () => {
    const flute = createElements([{ type: "flute", h: 0.25 }]);
    const { dispatch, svg } = setup({ left: flute, selected: 1 });
    fireEvent.pointerDown(handleAt(svg, "bottom"), {
      button: 0,
      clientX: 0,
      clientY: 0,
    });
    fireEvent.pointerMove(svg, { clientX: 0, clientY: 25 });
    expect(dispatch).toHaveBeenLastCalledWith(adjusting(1, { h: 0.5 }));
  });

  it("ignores other buttons on a handle", () => {
    const { dispatch, svg } = setup();
    fireEvent.pointerDown(handleAt(svg, "right"), { button: 2 });
    fireEvent.pointerMove(svg, { clientX: 25, clientY: 0 });
    expect(dispatch).not.toHaveBeenCalled();
  });
});
