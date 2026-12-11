import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Mock } from "vitest";
import { vi } from "vitest";
import { analyze } from "../../../src/core/analysis";
import type { ProfileElement } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import { DEFAULT_NAMING_OPTIONS } from "../../../src/core/naming/whelan";
import type { DragSource } from "../../../src/ui/drag";
import { ProfileDrawing } from "../../../src/ui/drawing/ProfileDrawing";
import type { DesignerAction } from "../../../src/ui/state/designer";
import type { RightSide } from "../../../src/core/sides";
import { CENTER_ID } from "../../../src/core/sides";
import { NO_CENTER } from "../../../src/core/sides";
import { ONE_SIDED } from "../../../src/core/sides";
import { patchCenter } from "../../../src/core/sides";
import { START } from "../../../src/ui/state/designer";
import { viewport } from "../../../src/ui/drawing/viewport";
import { nth } from "../../support/queries";
import { queryEvery } from "../../support/queries";
import { queryRequired } from "../../support/queries";
import { required } from "../../support/queries";

const PPI = 100;
const FRAME = viewport({ width: 0, depth: 0, endY: 0, rise: 0 }, PPI).frame;

function px(x: number): number {
  return FRAME.ox + x * FRAME.scale;
}

interface Options {
  readonly left?: ReadonlyArray<ProfileElement>;
  readonly analysed?: ReadonlyArray<ProfileElement>;
  readonly selected?: number | undefined;
  readonly right?: RightSide;
}

type Props = Parameters<typeof ProfileDrawing>[0] & {
  readonly dispatch: Mock<(action: DesignerAction) => void>;
  readonly drag: { current: DragSource | undefined };
};

function props(o: Options = {}): Props {
  const left = o.left ?? START;
  return {
    left,
    analysis: analyze(o.analysed ?? left, DEFAULT_NAMING_OPTIONS),
    right: o.right ?? ONE_SIDED,
    rightAnalysis: analyze(o.right?.elements ?? [], DEFAULT_NAMING_OPTIONS),
    selected: "selected" in o ? o.selected : START[1]?.id,
    ppi: PPI,
    dispatch: vi.fn<(action: DesignerAction) => void>(),
    drag: { current: undefined },
    actions: null,
    summary: null,
    name: analyze(o.analysed ?? left, DEFAULT_NAMING_OPTIONS).naming.name,
  };
}

function setup(o: Options = {}): Props & {
  svg: SVGSVGElement;
  hits: () => ReadonlyArray<SVGElement>;
  hit: (index: number) => SVGElement;
  rerender: (next: Props) => void;
} {
  const p = props(o);
  const { rerender } = render(<ProfileDrawing {...p} />);
  const svg = required(screen.getByRole("img", { name: /^Molding profile: / }), SVGSVGElement);
  const hits = (): ReadonlyArray<SVGElement> => queryEvery(svg, "path.hit", SVGElement);
  return {
    ...p,
    svg,
    hits,
    hit: (index) => nth(hits(), index),
    rerender: (next): void => {
      rerender(<ProfileDrawing {...next} />);
    },
  };
}

function handleAt(svg: SVGSVGElement, side: string): SVGElement {
  return queryRequired(svg, `rect.handle-${side}`, SVGElement);
}

function labels(svg: SVGSVGElement): ReadonlyArray<string | null> {
  return [...svg.querySelectorAll("text.elabel")].map((t) => t.textContent);
}

function segClasses(svg: SVGSVGElement): ReadonlyArray<string | null> {
  return [...svg.querySelectorAll("path.seg")].map((p) => p.getAttribute("class"));
}

describe("ProfileDrawing", () => {
  it("draws the board and every element, the selected one boxed", () => {
    const { svg } = setup();
    expect(svg.getAttribute("aria-label")).toBe(
      "Molding profile: FILLET and REVERSE OGEE with FILLET",
    );
    expect(svg.querySelector(".wood")).not.toBeNull();
    expect(labels(svg)).toEqual(["1 F", "2 R", "3 F"]);
    expect(segClasses(svg)).toEqual(["seg", "seg selected", "seg"]);
    expect(svg.querySelectorAll("rect.select-box")).toHaveLength(1);
  });

  it("boxes nothing without a selection", () => {
    const { svg } = setup({ selected: undefined });
    expect(segClasses(svg)).toEqual(["seg", "seg", "seg"]);
    expect(svg.querySelector("rect.select-box")).toBeNull();
  });

  it("draws the elements before the analysis catches up, numbered but without codes", () => {
    const { svg } = setup({ analysed: [] });
    expect(svg.querySelectorAll("path.seg")).toHaveLength(3);
    expect(labels(svg)).toEqual(["1", "2", "3"]);
  });

  it("hides the element ends, chord and numbers, and shows them again", () => {
    const { svg } = setup();
    const box = screen.getByRole("checkbox", { name: "Ends, chord and numbers" });
    fireEvent.click(box);
    expect(labels(svg)).toEqual([]);
    expect(svg.querySelector("circle.element-end")).toBeNull();
    expect(svg.querySelector(".chord")).toBeNull();
    expect(svg.querySelectorAll("path.hit")).toHaveLength(3);
    fireEvent.click(box);
    expect(labels(svg)).toEqual(["1 F", "2 R", "3 F"]);
    expect(svg.querySelector("circle.element-end")).not.toBeNull();
    expect(svg.querySelector(".chord")).not.toBeNull();
  });

  it("zooms with the scale slider", () => {
    const { dispatch } = setup();
    fireEvent.change(screen.getByRole("slider"), { target: { value: "128" } });
    expect(dispatch).toHaveBeenCalledWith({ type: "zoom", ppi: 128 });
  });
});

describe("ProfileDrawing moving along the profile", () => {
  it("shows the profile rebuilt with the element in place, and applies it on release", () => {
    const { dispatch, svg, hit } = setup();
    fireEvent.pointerDown(hit(2), {
      button: 0,
      clientX: px(0.1),
      clientY: 200,
      pointerId: 1,
    });
    expect(dispatch).toHaveBeenCalledWith({ type: "select", id: 3 });
    fireEvent.pointerMove(svg, { clientX: px(0.1) + 2, clientY: 200 });
    expect(labels(svg)).toEqual(["1 F", "2 R", "3 F"]);
    fireEvent.pointerMove(svg, { clientX: px(2), clientY: 195 });
    expect(labels(svg)).toEqual(["1 F", "2 dF", "3 R"]);
    expect(segClasses(svg)[0]).toBe("seg selected");
    expect(svg.querySelector("rect.handle")).toBeNull();
    fireEvent.pointerMove(svg, { clientX: px(2) + 5, clientY: 195 });
    expect(dispatch).not.toHaveBeenCalledWith(expect.objectContaining({ type: "place" }));
    fireEvent.pointerUp(svg);
    expect(dispatch).toHaveBeenLastCalledWith({ type: "place", side: "left", from: 2, slot: 0 });
    expect(labels(svg)).toEqual(["1 F", "2 R", "3 F"]);
  });

  it("selects an element pressed anywhere in its box, not only on its outline", () => {
    const { dispatch, svg } = setup({ selected: undefined });
    const boxes = queryEvery(svg, "rect.hit-box", SVGElement);
    expect(boxes).toHaveLength(3);
    expect(Number(boxes[1]?.getAttribute("height"))).toBeGreaterThan(12);
    fireEvent.pointerDown(nth(boxes, 1), {
      button: 0,
      clientX: px(0.6),
      clientY: 100,
    });
    expect(dispatch).toHaveBeenLastCalledWith({ type: "select", id: START[1]?.id });
    fireEvent.pointerMove(svg, { clientX: px(0.6) + 30, clientY: 101 });
    fireEvent.pointerUp(svg);
    expect(dispatch).toHaveBeenLastCalledWith(expect.objectContaining({ type: "place", from: 1 }));
  });

  it("gives a mirrored side no boxes to press", () => {
    const { svg } = setup({ right: { ...ONE_SIDED, mirror: true } });
    expect(svg.querySelectorAll("rect.hit-box")).toHaveLength(3);
  });

  it("only selects when the pointer doesn't move", () => {
    const { dispatch, svg, hit } = setup();
    fireEvent.pointerDown(hit(0), { button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerUp(svg);
    expect(dispatch).toHaveBeenCalledTimes(1);
  });

  it("ignores other buttons and moves without a press", () => {
    const { dispatch, svg, hit } = setup();
    fireEvent.pointerDown(hit(0), { button: 2 });
    fireEvent.pointerDown(svg, { button: 2 });
    fireEvent.pointerMove(svg, { clientX: px(2), clientY: 180 });
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("deselects when an empty spot is clicked", () => {
    const { dispatch, svg } = setup();
    fireEvent.pointerDown(queryRequired(svg, "path.wood", SVGElement), { button: 0 });
    expect(dispatch).toHaveBeenCalledWith({ type: "deselect" });
  });

  it("puts everything back when the drag is cancelled", () => {
    const { dispatch, svg, hit } = setup();
    fireEvent.pointerDown(hit(2), { button: 0, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(svg, { clientX: px(2), clientY: 0 });
    fireEvent.pointerCancel(svg);
    expect(labels(svg)).toEqual(["1 F", "2 R", "3 F"]);
    fireEvent.pointerUp(svg);
    expect(dispatch).toHaveBeenCalledTimes(1);
  });

  it("stops a drag whose element has gone", () => {
    const t = setup({ selected: undefined });
    fireEvent.pointerDown(t.hit(2), { button: 0, clientX: 0, clientY: 0 });
    t.rerender({ ...t, left: START.slice(0, 1) });
    fireEvent.pointerMove(t.svg, { clientX: 0, clientY: -40 });
    expect(t.dispatch).toHaveBeenCalledTimes(1);
  });
});

describe("ProfileDrawing drops", () => {
  it("shows a palette element in place while dragged over, and inserts it on drop", () => {
    const { dispatch, drag, svg } = setup();
    drag.current = { kind: "palette", elementType: "bead" };
    fireEvent.dragOver(svg, { clientX: px(2), clientY: 100 });
    fireEvent.dragOver(svg, { clientX: px(2) + 3, clientY: 100 });
    expect(labels(svg)).toEqual(["1 B", "2 F", "3 R", "4 F"]);
    expect(segClasses(svg)[0]).toBe("seg selected");
    fireEvent.drop(svg);
    expect(dispatch).toHaveBeenCalledWith({
      type: "insert",
      side: "left",
      elementType: "bead",
      index: 0,
    });
    expect(drag.current).toBeUndefined();
    expect(labels(svg)).toEqual(["1 F", "2 R", "3 F"]);
  });

  it("shows a dragged card in place and places it on drop", () => {
    const { dispatch, drag, svg } = setup();
    drag.current = { kind: "palette", elementType: "bead" };
    fireEvent.dragOver(svg, { clientX: px(-0.2), clientY: 100 });
    drag.current = { kind: "sequence", side: "left", index: 0 };
    fireEvent.dragOver(svg, { clientX: px(-0.2), clientY: 100 });
    expect(labels(svg)).toEqual(["1 R", "2 F", "3 dF"]);
    fireEvent.drop(svg);
    expect(dispatch).toHaveBeenCalledWith({ type: "place", side: "left", from: 0, slot: 2 });
  });

  it("ignores a drag it didn't start and a drop with nothing over it", () => {
    const { dispatch, drag, svg } = setup();
    fireEvent.dragOver(svg, { clientX: px(1), clientY: 100 });
    drag.current = { kind: "palette", elementType: "bead" };
    fireEvent.drop(svg);
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("keeps the preview while moving inside the drawing and clears it on leaving", () => {
    const { drag, svg } = setup();
    drag.current = { kind: "palette", elementType: "bead" };
    fireEvent.dragOver(svg, { clientX: px(2), clientY: 100 });
    fireEvent.dragLeave(svg, { relatedTarget: svg.querySelector("path.wood") });
    expect(labels(svg)).toHaveLength(4);
    fireEvent.dragLeave(svg, { relatedTarget: document.body });
    expect(labels(svg)).toHaveLength(3);
  });

  it("leaves a pointer drag's preview alone when a drag leaves", () => {
    const { svg, hit } = setup();
    fireEvent.pointerDown(hit(2), { button: 0, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(svg, { clientX: px(2), clientY: 0 });
    fireEvent.dragLeave(svg, { relatedTarget: null });
    expect(labels(svg)).toEqual(["1 F", "2 dF", "3 R"]);
  });
});

describe("ProfileDrawing steps and handles", () => {
  it("sets the step when an element is dragged up or down", () => {
    const { dispatch, svg, hit } = setup();
    fireEvent.pointerDown(hit(2), { button: 0, clientX: 100, clientY: 200 });
    fireEvent.pointerMove(svg, { clientX: 101, clientY: 170 });
    expect(dispatch).toHaveBeenLastCalledWith({ type: "update", id: 3, patch: { step: 0.25 } });
    fireEvent.pointerUp(svg);
    expect(dispatch).not.toHaveBeenCalledWith(expect.objectContaining({ type: "place" }));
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

  it("resizes with a side handle, keeping proportions with Shift or ⌘", () => {
    const { dispatch, svg } = setup();
    fireEvent.pointerDown(handleAt(svg, "right"), {
      button: 0,
      clientX: 0,
      clientY: 0,
    });
    fireEvent.pointerMove(svg, { clientX: 25, clientY: 0 });
    expect(dispatch).toHaveBeenLastCalledWith({ type: "update", id: 2, patch: { w: 1 } });
    const both = { type: "update", id: 2, patch: { w: 1, h: 0.6875 } };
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
    expect(dispatch).toHaveBeenLastCalledWith({
      type: "update",
      id: 2,
      patch: { w: 1, h: 0.6875 },
    });
  });

  it("grows a rise when its bottom handle is dragged down", () => {
    const { dispatch, svg } = setup();
    fireEvent.pointerDown(handleAt(svg, "bottom"), {
      button: 0,
      clientX: 0,
      clientY: 0,
    });
    fireEvent.pointerMove(svg, { clientX: 0, clientY: 25 });
    expect(dispatch).toHaveBeenLastCalledWith({ type: "update", id: 2, patch: { h: 0.75 } });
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
    expect(dispatch).toHaveBeenLastCalledWith({ type: "update", id: 1, patch: { h: 0.5 } });
  });

  it("ignores other buttons on a handle", () => {
    const { dispatch, svg } = setup();
    fireEvent.pointerDown(handleAt(svg, "right"), { button: 2 });
    fireEvent.pointerMove(svg, { clientX: 25, clientY: 0 });
    expect(dispatch).not.toHaveBeenCalled();
  });
});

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

  it("drops a palette element right of the middle onto the right side", () => {
    const { dispatch, drag, svg } = setup({ right: twoSidedRight });
    drag.current = { kind: "palette", elementType: "bead" };
    fireEvent.dragOver(svg, { clientX: px(3), clientY: 100 });
    fireEvent.drop(svg);
    expect(dispatch).toHaveBeenCalledWith({
      type: "insert",
      side: "right",
      elementType: "bead",
      index: 3,
    });
    drag.current = { kind: "palette", elementType: "bead" };
    fireEvent.dragOver(svg, { clientX: px(0.5), clientY: 100 });
    fireEvent.drop(svg);
    expect(dispatch).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: "insert", side: "left" }),
    );
  });

  it("shows a right-side drop before it happens", () => {
    const { drag, svg } = setup({ right: twoSidedRight });
    drag.current = { kind: "palette", elementType: "bead" };
    fireEvent.dragOver(svg, { clientX: px(3), clientY: 100 });
    expect(labels(svg)).toEqual(["1 F", "2 R", "3 F", "1 F", "2 R", "3 F", "4 B", "℄ F"]);
  });

  it("moves a right-side element along its own side", () => {
    const { dispatch, svg, hit } = setup({ right: twoSidedRight, selected: undefined });
    const fillet = hit(5);
    fireEvent.pointerDown(fillet, { button: 0, clientX: px(2.6), clientY: 200 });
    expect(dispatch).toHaveBeenLastCalledWith({ type: "select", id: 6 });
    fireEvent.pointerMove(svg, { clientX: px(1.68), clientY: 198 });
    fireEvent.pointerUp(svg);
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
    expect(dispatch).toHaveBeenLastCalledWith({ type: "update", id: 5, patch: { w: 1 } });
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
    fireEvent.pointerDown(center, { button: 0, clientX: px(1.25), clientY: 100 });
    expect(dispatch).toHaveBeenLastCalledWith({ type: "select", id: CENTER_ID });
    fireEvent.pointerMove(svg, { clientX: px(2), clientY: 160 });
    fireEvent.pointerUp(svg);
    expect(dispatch).toHaveBeenCalledTimes(1);
    fireEvent.pointerDown(center, { button: 2 });
    expect(dispatch).toHaveBeenCalledTimes(1);
  });

  it("resizes the selected center element with its handles, a fillet down to nothing", () => {
    const { dispatch, svg } = setup({ right: twoSidedRight, selected: CENTER_ID });
    expect(svg.querySelector("rect.handle-bottom")).toBeNull();
    const handle = handleAt(svg, "right");
    fireEvent.pointerDown(handle, { button: 0, clientX: 0, clientY: 0 });
    expect(dispatch).toHaveBeenLastCalledWith({ type: "checkpoint" });
    fireEvent.pointerMove(svg, { clientX: -100, clientY: 0 });
    expect(dispatch).toHaveBeenLastCalledWith({ type: "updateCenter", patch: { w: 0 } });
  });

  const mirrored: RightSide = { ...ONE_SIDED, mirror: true };

  it("drags a symmetric element onto the center line to make it the center element", () => {
    const { dispatch, svg, hit } = setup({ right: mirrored, selected: undefined });
    fireEvent.pointerDown(hit(0), { button: 0, clientX: px(1), clientY: 200 });
    fireEvent.pointerMove(svg, { clientX: px(1.12), clientY: 199 });
    expect(labels(svg)).toEqual(["1 F", "2 R", "3 F", "1 F", "2 R", "3 F"]);
    const band = queryRequired(svg, "rect.center-target", SVGElement);
    expect(Number(band.getAttribute("width"))).toBeCloseTo(0.1875 * PPI);
    expect(Number(band.getAttribute("x"))).toBeCloseTo(px(1.125 - 0.1875 / 2));
    expect(svg.querySelector("rect.handle")).toBeNull();
    fireEvent.pointerUp(svg);
    expect(dispatch).toHaveBeenLastCalledWith({
      type: "center",
      source: { kind: "side", side: "left", index: 0 },
    });
  });

  it("moves an element that can't sit on the center line along its side instead", () => {
    const { dispatch, svg, hit } = setup({ right: mirrored, selected: undefined });
    fireEvent.pointerDown(hit(1), {
      button: 0,
      clientX: px(0.5),
      clientY: 200,
    });
    fireEvent.pointerMove(svg, { clientX: px(1.12), clientY: 199 });
    expect(svg.querySelector("rect.center-target")).toBeNull();
    fireEvent.pointerUp(svg);
    expect(dispatch).toHaveBeenLastCalledWith({ type: "place", side: "left", from: 1, slot: 0 });
  });

  it("drops a palette element or a card on the center line or the center element", () => {
    const { dispatch, drag, svg } = setup({ right: mirrored });
    drag.current = { kind: "palette", elementType: "gothicBead" };
    fireEvent.dragOver(svg, { clientX: px(1.125), clientY: 100 });
    expect(labels(svg)).not.toContain("℄ G");
    expect(svg.querySelectorAll("rect.center-target")).toHaveLength(1);
    fireEvent.drop(svg);
    expect(dispatch).toHaveBeenLastCalledWith({
      type: "center",
      source: { kind: "new", type: "gothicBead" },
    });
    drag.current = { kind: "sequence", side: "left", index: 2 };
    fireEvent.dragOver(svg, { clientX: px(1.13), clientY: 100 });
    fireEvent.drop(svg);
    expect(dispatch).toHaveBeenLastCalledWith({
      type: "center",
      source: { kind: "side", side: "left", index: 2 },
    });
  });

  it("drops a palette element on the center element to replace it", () => {
    const t = setup({ right: twoSidedRight });
    t.drag.current = { kind: "palette", elementType: "bead" };
    fireEvent.dragOver(t.svg, { clientX: px(1.4), clientY: 100 });
    fireEvent.drop(t.svg);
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
    const { dispatch, svg, hit } = setup({ right: twoSidedRight, selected: undefined });
    fireEvent.pointerDown(hit(0), { button: 0, clientX: 100, clientY: 200 });
    fireEvent.pointerMove(svg, { clientX: 101, clientY: 170 });
    expect(dispatch).toHaveBeenLastCalledWith({ type: "update", id: 1, patch: { step: 0.25 } });
  });
});
