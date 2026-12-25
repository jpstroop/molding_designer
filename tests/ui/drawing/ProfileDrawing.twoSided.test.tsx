import { fireEvent } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { mediaQuery } from "dtaw-common/testing";
import type { RightSide } from "../../../src/core/sides";
import { CENTER_ID } from "../../../src/core/sides";
import { NO_CENTER } from "../../../src/core/sides";
import { ONE_SIDED } from "../../../src/core/sides";
import { patchCenter } from "../../../src/core/sides";
import { ZOOM } from "../../../src/ui/drawing/viewport";
import { COARSE_POINTER } from "../../../src/ui/events/useCoarsePointer";
import { START } from "../../../src/ui/state/sample";
import { adjusting } from "../../support/designer";
import { letGo } from "../../support/dragging";
import { moveOver } from "../../support/dragging";
import { press } from "../../support/dragging";
import { dropIt } from "../../support/profileDrawing";
import { handleAt } from "../../support/profileDrawing";
import { hover } from "../../support/profileDrawing";
import { labels } from "../../support/profileDrawing";
import { markX } from "../../support/profileDrawing";
import { PPI } from "../../support/profileDrawing";
import { px } from "../../support/profileDrawing";
import { segClasses } from "../../support/profileDrawing";
import { setup } from "../../support/profileDrawing";
import { queryEvery } from "../../support/queries";
import { queryRequired } from "../../support/queries";

describe("ProfileDrawing two-sided", () => {
  const twoSidedRight: RightSide = {
    elements: START.map((e, i) => ({ ...e, id: 4 + i })),
    mirror: false,
    center: patchCenter(NO_CENTER, { w: 0.5 }),
  };

  it("draws a mirrored right side lighter, and can't press it", () => {
    const { svg, hits } = setup({ right: { ...ONE_SIDED, mirror: true } });
    expect(labels(svg)).toEqual(["1 F", "2 R", "3 F", "1 F", "2 R", "3 F"]);
    expect(segClasses(svg).filter((c) => c === "seg mirror")).toHaveLength(3);
    expect(hits()).toHaveLength(3);
    expect(svg.querySelectorAll(".edge")).toHaveLength(2);
  });

  it("shows a carried element's mirrored copy as a gap too", () => {
    const { svg, hit } = setup({ right: { ...ONE_SIDED, mirror: true }, selected: undefined });
    press(hit(2), "mouse", px(0.1), 200);
    moveOver(svg, px(1), 195);
    expect(labels(svg)).toEqual(["1 F", "2 R", "3 F", "1 F", "2 R", "3 F"]);
    expect(segClasses(svg)).toEqual([
      "seg",
      "seg",
      "seg carried",
      "seg mirror",
      "seg mirror",
      "seg carried",
    ]);
    letGo();
  });

  it("drops a palette element right of the middle onto the right side", () => {
    const { dispatch, drag, svg } = setup({ right: twoSidedRight });
    drag.begin({ kind: "palette", elementType: "bead" });
    hover(drag, svg, px(3));
    dropIt(drag);
    expect(dispatch).toHaveBeenCalledWith({
      type: "insert",
      side: "right",
      elementType: "bead",
      index: 3,
    });
    drag.begin({ kind: "palette", elementType: "bead" });
    hover(drag, svg, px(0.5));
    dropIt(drag);
    expect(dispatch).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: "insert", side: "left" }),
    );
  });

  it("marks a right-side drop before it happens", () => {
    const { drag, svg, target } = setup({ right: twoSidedRight });
    drag.begin({ kind: "palette", elementType: "bead" });
    hover(drag, svg, px(3));
    expect(labels(svg)).toEqual(["1 F", "2 R", "3 F", "1 F", "2 R", "3 F", "℄ F"]);
    const at = target.markAt({ kind: "insert", side: "right", elementType: "bead", slot: 3 });
    expect(markX(svg)).toBeCloseTo(px(at ?? NaN));
  });

  it("moves a right-side element along its own side", () => {
    const { dispatch, svg, hit } = setup({ right: twoSidedRight, selected: undefined });
    press(hit(5), "mouse", px(2.6), 200);
    expect(dispatch).toHaveBeenLastCalledWith({ type: "select", id: 6 });
    moveOver(svg, px(1.68), 198);
    letGo();
    expect(dispatch).toHaveBeenLastCalledWith({ type: "place", side: "right", from: 2, slot: 0 });
  });

  it("widens a right-side element from its right handle, the side that moves", () => {
    const { dispatch, svg } = setup({ right: twoSidedRight, selected: 5 });
    expect(svg.querySelector("rect.handle-left")).toBeNull();
    const box = queryRequired(svg, "rect.select-box", SVGElement);
    const handle = handleAt(svg, "right");
    expect(Number(handle.getAttribute("x")) + 5).toBeCloseTo(
      Number(box.getAttribute("x")) + Number(box.getAttribute("width")),
    );
    fireEvent.pointerDown(handle, { button: 0, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(svg, { clientX: 25, clientY: 0 });
    expect(dispatch).toHaveBeenLastCalledWith(adjusting(5, { w: 1 }));
  });

  it("draws a center element, which can be selected but not moved or stepped", () => {
    const bead = patchCenter(NO_CENTER, { type: "bead" });
    const { dispatch, svg, hits, hit } = setup({
      right: { ...ONE_SIDED, mirror: true, center: bead },
      selected: undefined,
    });
    expect(labels(svg)).toEqual(["1 F", "2 R", "3 F", "1 F", "2 R", "3 F", "℄ B"]);
    expect(hits()).toHaveLength(4);
    const center = hit(3);
    press(center, "mouse", px(1.25), 100);
    expect(dispatch).toHaveBeenLastCalledWith({ type: "select", id: CENTER_ID });
    moveOver(svg, px(2), 160);
    letGo();
    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(document.querySelector(".drag-ghost")).toBeNull();
    fireEvent.pointerDown(center, { button: 2 });
    expect(dispatch).toHaveBeenCalledTimes(1);
  });

  it("keeps a center bead's knobs inside the drawing for a coarse pointer at the least scale", () => {
    mediaQuery(COARSE_POINTER, true);
    const bead = patchCenter(NO_CENTER, { type: "bead" });
    const { svg } = setup({
      right: { ...ONE_SIDED, mirror: true, center: bead },
      selected: CENTER_ID,
      ppi: ZOOM.min,
    });
    const knobs = queryEvery(svg, "circle.knob", SVGElement);
    expect(knobs.map((k) => k.getAttribute("class"))).toContain("handle knob handle-top");
    for (const k of knobs) {
      expect(Number(k.getAttribute("cy")) - Number(k.getAttribute("r"))).toBeGreaterThanOrEqual(0);
    }
  });

  it("resizes the selected center element with its handles, a fillet down to nothing", () => {
    const { dispatch, svg } = setup({ right: twoSidedRight, selected: CENTER_ID });
    expect(svg.querySelector("rect.handle-bottom")).toBeNull();
    expect(svg.querySelector(".handle-step")).toBeNull();
    const handle = handleAt(svg, "right");
    fireEvent.pointerDown(handle, { button: 0, clientX: 0, clientY: 0 });
    expect(dispatch).toHaveBeenLastCalledWith({ type: "checkpoint" });
    fireEvent.pointerMove(svg, { clientX: -100, clientY: 0 });
    expect(dispatch).toHaveBeenLastCalledWith({ type: "updateCenter", patch: { w: 0 } });
  });

  const mirrored: RightSide = { ...ONE_SIDED, mirror: true };

  it("drags a symmetric element onto the center line to make it the center element", () => {
    const { dispatch, svg, hit } = setup({ right: mirrored, selected: undefined });
    press(hit(0), "mouse", px(1), 200);
    moveOver(svg, px(1.12), 199);
    expect(labels(svg)).toEqual(["1 F", "2 R", "3 F", "1 F", "2 R", "3 F"]);
    const band = queryRequired(svg, "rect.center-target", SVGElement);
    expect(Number(band.getAttribute("width"))).toBeCloseTo(0.1875 * PPI);
    expect(Number(band.getAttribute("x"))).toBeCloseTo(px(1.125 - 0.1875 / 2));
    expect(svg.querySelector("line.insert-mark")).toBeNull();
    expect(svg.querySelector("rect.handle")).toBeNull();
    letGo();
    expect(dispatch).toHaveBeenLastCalledWith({
      type: "center",
      source: { kind: "side", side: "left", index: 0 },
    });
  });

  it("moves an element that can't sit on the center line along its side instead", () => {
    const { dispatch, svg, hit } = setup({ right: mirrored, selected: undefined });
    press(hit(1), "mouse", px(0.5), 200);
    moveOver(svg, px(1.12), 199);
    expect(svg.querySelector("rect.center-target")).toBeNull();
    letGo();
    expect(dispatch).toHaveBeenLastCalledWith({ type: "place", side: "left", from: 1, slot: 0 });
  });

  it("drops a palette element or a card on the center line or the center element", () => {
    const { dispatch, drag, svg } = setup({ right: mirrored });
    drag.begin({ kind: "palette", elementType: "gothicBead" });
    hover(drag, svg, px(1.125));
    expect(labels(svg)).not.toContain("℄ G");
    expect(svg.querySelectorAll("rect.center-target")).toHaveLength(1);
    dropIt(drag);
    expect(dispatch).toHaveBeenLastCalledWith({
      type: "center",
      source: { kind: "new", type: "gothicBead" },
    });
    drag.begin({ kind: "sequence", side: "left", index: 2 });
    hover(drag, svg, px(1.13));
    dropIt(drag);
    expect(dispatch).toHaveBeenLastCalledWith({
      type: "center",
      source: { kind: "side", side: "left", index: 2 },
    });
  });

  it("drops a palette element on the center element to replace it", () => {
    const t = setup({ right: twoSidedRight });
    t.drag.begin({ kind: "palette", elementType: "bead" });
    hover(t.drag, t.svg, px(1.4));
    dropIt(t.drag);
    expect(t.dispatch).toHaveBeenLastCalledWith({
      type: "center",
      source: { kind: "new", type: "bead" },
    });
  });

  it("puts the sides back to back with no center element drawn", () => {
    const { svg } = setup({ right: { ...twoSidedRight, center: NO_CENTER } });
    expect(labels(svg)).toEqual(["1 F", "2 R", "3 F", "1 F", "2 R", "3 F"]);
  });

  it("raises an innermost element above the center element on a two-sided profile", () => {
    const { dispatch, svg } = setup({ right: twoSidedRight, selected: START[0]?.id });
    const step = queryRequired(svg, "circle.handle-step", SVGElement);
    fireEvent.pointerDown(step, { button: 0, clientX: 100, clientY: 200 });
    fireEvent.pointerMove(svg, { clientX: 101, clientY: 170 });
    expect(dispatch).toHaveBeenLastCalledWith(adjusting(1, { step: 0.25 }));
  });
});
