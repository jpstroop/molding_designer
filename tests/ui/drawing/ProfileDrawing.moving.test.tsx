import { fireEvent } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { mediaQuery } from "dtaw-common/testing";
import { createElements } from "../../../src/core/element";
import { profileFromCode } from "../../../src/core/naming/fromCode";
import { ONE_SIDED } from "../../../src/core/sides";
import { ZOOM } from "../../../src/ui/drawing/viewport";
import { COARSE_POINTER } from "../../../src/ui/events/useCoarsePointer";
import { START } from "../../../src/ui/state/sample";
import { letGo } from "../../support/dragging";
import { moveOver } from "../../support/dragging";
import { press } from "../../support/dragging";
import { dropIt } from "../../support/profileDrawing";
import { ghostPath } from "../../support/profileDrawing";
import { handleAt } from "../../support/profileDrawing";
import { hover } from "../../support/profileDrawing";
import { labels } from "../../support/profileDrawing";
import { markX } from "../../support/profileDrawing";
import { px } from "../../support/profileDrawing";
import { segClasses } from "../../support/profileDrawing";
import { setup } from "../../support/profileDrawing";
import { nth } from "../../support/queries";
import { queryEvery } from "../../support/queries";
import { queryRequired } from "../../support/queries";
import { touch } from "../../support/touches";

describe("ProfileDrawing moving along the profile", () => {
  it("carries an element over the profile as it is, marks where it would land, and places it", () => {
    const { dispatch, svg, hit, target } = setup();
    const d = hit(2).getAttribute("d");
    press(hit(2), "mouse", px(0.1), 200);
    expect(dispatch).toHaveBeenCalledWith({ type: "select", id: 3 });
    expect(segClasses(svg)[2]).toBe("seg lifted");
    moveOver(svg, px(0.1) + 2, 200);
    expect(document.querySelector(".drag-ghost")).toBeNull();
    expect(svg.querySelector("line.insert-mark")).toBeNull();
    moveOver(svg, px(2), 195);
    expect(labels(svg)).toEqual(["1 F", "2 R", "3 F"]);
    expect(segClasses(svg)).toEqual(["seg", "seg selected", "seg carried"]);
    expect(ghostPath()).toBe(d);
    const at = target.markAt({ kind: "place", side: "left", from: 2, slot: 0 }) ?? NaN;
    expect(markX(svg)).toBeCloseTo(px(at));
    expect(svg.querySelector("rect.select-box")).toBeNull();
    expect(svg.querySelector(".handle")).toBeNull();
    expect(dispatch).not.toHaveBeenCalledWith(expect.objectContaining({ type: "place" }));
    letGo();
    expect(dispatch).toHaveBeenLastCalledWith({ type: "place", side: "left", from: 2, slot: 0 });
    expect(svg.querySelector("line.insert-mark")).toBeNull();
    expect(document.querySelector(".drag-ghost")).toBeNull();
    expect(segClasses(svg)).toEqual(["seg", "seg selected", "seg"]);
  });

  it("marks the slot between two elements where a carried one would go", () => {
    const { dispatch, svg, hit, target } = setup({ selected: undefined });
    press(hit(0), "mouse", px(1), 200);
    moveOver(svg, px(0.2), 200);
    const at = target.markAt({ kind: "place", side: "left", from: 0, slot: 1 }) ?? NaN;
    expect(markX(svg)).toBeCloseTo(px(at));
    letGo();
    expect(dispatch).toHaveBeenLastCalledWith({ type: "place", side: "left", from: 0, slot: 1 });
  });

  it("carries an element off the profile and back, marking nothing while it is away", () => {
    const { dispatch, svg, hit } = setup();
    press(hit(2), "mouse", px(0.1), 200);
    moveOver(document.body, px(0.1), 600);
    expect(svg.querySelector("line.insert-mark")).toBeNull();
    expect(segClasses(svg)[2]).toBe("seg carried");
    expect(ghostPath()).toBe(hit(2).getAttribute("d"));
    moveOver(svg, px(2), 195);
    expect(svg.querySelector("line.insert-mark")).not.toBeNull();
    letGo();
    expect(dispatch).toHaveBeenLastCalledWith({ type: "place", side: "left", from: 2, slot: 0 });
  });

  it("selects an element pressed anywhere in its box, not only on its outline", () => {
    const { dispatch, svg } = setup({ selected: undefined });
    const boxes = queryEvery(svg, "rect.hit-box", SVGElement);
    expect(boxes).toHaveLength(3);
    expect(Number(boxes[1]?.getAttribute("height"))).toBeGreaterThan(12);
    press(nth(boxes, 1), "mouse", px(0.6), 100);
    expect(dispatch).toHaveBeenLastCalledWith({ type: "select", id: START[1]?.id });
    moveOver(svg, px(0.6) + 30, 101);
    letGo();
    expect(dispatch).toHaveBeenLastCalledWith(expect.objectContaining({ type: "place", from: 1 }));
  });

  it("gives a mirrored side no boxes to press", () => {
    const { svg } = setup({ right: { ...ONE_SIDED, mirror: true } });
    expect(svg.querySelectorAll("rect.hit-box")).toHaveLength(3);
  });

  it("only selects when the pointer doesn't move, and lifts the element only while pressed", () => {
    const { dispatch, svg, hit } = setup();
    press(hit(0), "mouse", 10, 10);
    expect(segClasses(svg)[0]).toBe("seg lifted");
    letGo();
    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(segClasses(svg)[0]).toBe("seg");
  });

  it("ignores other buttons and moves without a press", () => {
    const { dispatch, svg, hit } = setup();
    fireEvent.pointerDown(hit(0), { button: 2 });
    fireEvent.pointerDown(svg, { button: 2 });
    fireEvent.pointerMove(svg, { clientX: px(2), clientY: 180 });
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("captures the pointer on the drawing when an element or handle is pressed", () => {
    const capture = vi.spyOn(Element.prototype, "setPointerCapture");
    const { svg, hit } = setup();
    fireEvent.pointerDown(queryRequired(svg, "path.wood", SVGElement), { button: 0, pointerId: 3 });
    expect(capture).not.toHaveBeenCalled();
    press(hit(2));
    expect(capture.mock.contexts).toEqual([svg]);
    expect(capture).toHaveBeenLastCalledWith(1);
    letGo();
    fireEvent.pointerDown(handleAt(svg, "right"), { button: 0, pointerId: 5 });
    expect(capture.mock.contexts).toEqual([svg, svg]);
    expect(capture).toHaveBeenLastCalledWith(5);
    capture.mockRestore();
  });

  it("keeps a press when another pointer goes down on the drawing, capturing it too", () => {
    const capture = vi.spyOn(Element.prototype, "setPointerCapture");
    const { dispatch, svg, hit } = setup();
    press(hit(2));
    fireEvent.pointerDown(queryRequired(svg, "path.wood", SVGElement), { button: 0, pointerId: 2 });
    expect(capture).toHaveBeenLastCalledWith(2);
    expect(dispatch).not.toHaveBeenCalledWith({ type: "deselect" });
    letGo();
    fireEvent.pointerDown(handleAt(svg, "right"), { button: 0, pointerId: 3 });
    fireEvent.pointerDown(queryRequired(svg, "path.wood", SVGElement), { button: 0, pointerId: 4 });
    expect(capture).toHaveBeenLastCalledWith(4);
    expect(dispatch).not.toHaveBeenCalledWith({ type: "deselect" });
    capture.mockRestore();
  });

  it("gives up a press on an element or handle when a second finger lands, but not a drag", () => {
    mediaQuery(COARSE_POINTER, true);
    const { dispatch, svg, hit } = setup();
    const board = queryRequired(svg, "path.wood", SVGElement);
    const knob = (): SVGElement => queryRequired(svg, "circle.handle-right", SVGElement);
    const second = { id: 2, on: board, x: 400, y: 100 };
    const unpressed: unknown = expect.objectContaining({ type: "unpress" });
    for (const pressed of [(): SVGElement => hit(2), knob]) {
      const first = { id: 1, on: pressed(), x: 100, y: 100 };
      const dragged = { ...first, x: 130 };
      touch("touchstart", first, [first]);
      touch("touchstart", second, [first, second]);
      expect(dispatch).toHaveBeenLastCalledWith(unpressed);
      dispatch.mockClear();
      touch("touchmove", dragged, [dragged, second]);
      expect(dispatch.mock.calls.map(([a]) => a.type)).not.toContain("adjust");
      expect(document.querySelector(".drag-ghost")).toBeNull();
      touch("touchend", second, [dragged]);
      touch("touchend", dragged, []);
      dispatch.mockClear();
      touch("touchstart", first, [first]);
      touch("touchmove", dragged, [dragged]);
      touch("touchstart", second, [dragged, second]);
      expect(dispatch).not.toHaveBeenCalledWith(unpressed);
      touch("touchend", second, [dragged]);
      touch("touchend", dragged, []);
    }
  });

  it("keeps a touch on an element or handle from scrolling, and lets one on the board pan", () => {
    const { svg, hit } = setup();
    const touched = (target: Element): boolean => {
      const ev = new TouchEvent("touchstart", { bubbles: true, cancelable: true });
      target.dispatchEvent(ev);
      return ev.defaultPrevented;
    };
    expect(touched(hit(0))).toBe(true);
    expect(touched(handleAt(svg, "right"))).toBe(true);
    expect(touched(queryRequired(svg, "path.wood", SVGElement))).toBe(false);
  });

  it("deselects when an empty spot is clicked", () => {
    const { dispatch, svg } = setup();
    fireEvent.pointerDown(queryRequired(svg, "path.wood", SVGElement), { button: 0 });
    expect(dispatch).toHaveBeenCalledWith({ type: "deselect" });
  });

  it("leaves the element where it was when let go away from the profile and the lists", () => {
    const { dispatch, svg, hit } = setup();
    press(hit(2), "mouse", px(0.1), 200);
    moveOver(svg, px(2), 195);
    moveOver(document.body, px(2), 700);
    letGo();
    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(segClasses(svg)).toEqual(["seg", "seg selected", "seg"]);
    expect(document.querySelector(".drag-ghost")).toBeNull();
  });

  it("leaves the element where it was when the browser takes the pointer", () => {
    const { dispatch, svg, hit } = setup();
    press(hit(2), "mouse", px(0.1), 200);
    moveOver(svg, px(2), 195);
    fireEvent.pointerCancel(svg, { pointerId: 1 });
    expect(labels(svg)).toEqual(["1 F", "2 R", "3 F"]);
    expect(svg.querySelector("line.insert-mark")).toBeNull();
    expect(segClasses(svg)).toEqual(["seg", "seg selected", "seg"]);
    letGo();
    expect(dispatch).toHaveBeenCalledTimes(1);
  });

  it("leaves the element where it was on Escape", () => {
    const { dispatch, svg, hit } = setup();
    press(hit(2), "mouse", px(0.1), 200);
    moveOver(svg, px(2), 195);
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(svg.querySelector("line.insert-mark")).toBeNull();
    expect(document.querySelector(".drag-ghost")).toBeNull();
    letGo();
    expect(dispatch).toHaveBeenCalledTimes(1);
  });

  it("stops a handle drag whose element has gone", () => {
    const t = setup({ selected: START[2]?.id });
    fireEvent.pointerDown(handleAt(t.svg, "right"), { button: 0, clientX: 0, clientY: 0 });
    t.rerender({ ...t, profile: { ...t.profile, left: START.slice(0, 1) } });
    fireEvent.pointerMove(t.svg, { clientX: 40, clientY: 0 });
    expect(t.dispatch).toHaveBeenCalledExactlyOnceWith({ type: "checkpoint" });
  });
});

describe("ProfileDrawing drops", () => {
  it("marks where a palette element dragged over would go, and inserts it on drop", () => {
    const { dispatch, drag, svg, target } = setup();
    drag.begin({ kind: "palette", elementType: "bead" });
    hover(drag, svg, px(2));
    hover(drag, svg, px(2) + 3);
    expect(labels(svg)).toEqual(["1 F", "2 R", "3 F"]);
    const at = target.markAt({ kind: "insert", side: "left", elementType: "bead", slot: 0 });
    expect(markX(svg)).toBeCloseTo(px(at ?? NaN));
    dropIt(drag);
    expect(dispatch).toHaveBeenCalledWith({
      type: "insert",
      side: "left",
      elementType: "bead",
      index: 0,
    });
    expect(svg.querySelector("line.insert-mark")).toBeNull();
  });

  it("marks where a dragged card would go, shows its element as a gap, and places it on drop", () => {
    const { dispatch, drag, svg } = setup();
    drag.begin({ kind: "palette", elementType: "bead" });
    hover(drag, svg, px(-0.2));
    drag.begin({ kind: "sequence", side: "left", index: 0 });
    hover(drag, svg, px(-0.2));
    expect(labels(svg)).toEqual(["1 F", "2 R", "3 F"]);
    expect(segClasses(svg)).toEqual(["seg carried", "seg selected", "seg"]);
    dropIt(drag);
    expect(dispatch).toHaveBeenCalledWith({ type: "place", side: "left", from: 0, slot: 2 });
  });

  it("ignores a drag it didn't start and a drop with nothing over it", () => {
    const { dispatch, drag, svg } = setup();
    hover(drag, svg, px(1));
    expect(labels(svg)).toHaveLength(3);
    drag.begin({ kind: "palette", elementType: "bead" });
    dropIt(drag);
    expect(dispatch).not.toHaveBeenCalled();
    expect(svg.getAttribute("data-drop")).toBe("drawing");
  });

  it("draws the mark from the top of the room above the drawing to its bottom", () => {
    const left = createElements(profileFromCode("FQVQF"));
    const { drag, svg } = setup({ left, selected: undefined, ppi: ZOOM.min });
    drag.begin({ kind: "palette", elementType: "bead" });
    hover(drag, svg, px(2));
    const [, y = 0, , height = 0] = (svg.getAttribute("viewBox") ?? "").split(" ").map(Number);
    expect(y).toBeLessThan(0);
    const mark = queryRequired(svg, "line.insert-mark", SVGElement);
    expect([mark.getAttribute("y1"), mark.getAttribute("y2")]).toEqual([`${y}`, `${height + y}`]);
  });

  it("keeps the mark while moving inside the drawing and clears it on leaving", () => {
    const { drag, svg } = setup();
    drag.begin({ kind: "palette", elementType: "bead" });
    hover(drag, svg, px(2));
    hover(drag, svg.querySelector("path.wood"), px(2) + 3);
    expect(svg.querySelectorAll("line.insert-mark")).toHaveLength(1);
    hover(drag, document.body, px(2));
    expect(svg.querySelector("line.insert-mark")).toBeNull();
  });
});
