import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Mock } from "vitest";
import { vi } from "vitest";
import { analyze } from "../../../src/core/analysis";
import type { Kit } from "../../../src/core/cutcheck/kit";
import { DEFAULT_KIT } from "../../../src/core/cutcheck/kit";
import type { Element } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import { DEFAULT_NAMING_OPTIONS } from "../../../src/core/naming/whelan";
import type { DragSource } from "../../../src/ui/drag";
import { ProfileDrawing } from "../../../src/ui/drawing/ProfileDrawing";
import type { DesignerAction } from "../../../src/ui/state/designer";
import { START } from "../../../src/ui/state/designer";

const PPI = 100;
const OX = 30 + 0.5 * PPI;

function px(x: number): number {
  return OX + x * PPI;
}

interface Options {
  readonly els?: ReadonlyArray<Element>;
  readonly analysed?: ReadonlyArray<Element>;
  readonly kit?: Kit;
  readonly checkOn?: boolean;
  readonly selected?: number | undefined;
}

type Props = Parameters<typeof ProfileDrawing>[0] & {
  readonly dispatch: Mock<(action: DesignerAction) => void>;
  readonly drag: { current: DragSource | undefined };
};

function props(o: Options = {}): Props {
  const els = o.els ?? START;
  const kit = o.kit ?? DEFAULT_KIT;
  return {
    els,
    analysis: analyze(o.analysed ?? els, DEFAULT_NAMING_OPTIONS, kit),
    opts: DEFAULT_NAMING_OPTIONS,
    kit,
    checkOn: o.checkOn ?? true,
    selected: "selected" in o ? o.selected : START[1]?.id,
    ppi: PPI,
    dispatch: vi.fn<(action: DesignerAction) => void>(),
    drag: { current: undefined },
    actions: null,
  };
}

function setup(o: Options = {}): Props & {
  svg: SVGSVGElement;
  hits: () => ReadonlyArray<SVGPathElement>;
  rerender: (next: Props) => void;
} {
  const p = props(o);
  const { rerender } = render(<ProfileDrawing {...p} />);
  const svg = screen.getByRole("img") as unknown as SVGSVGElement;
  return {
    ...p,
    svg,
    hits: () => [...svg.querySelectorAll<SVGPathElement>("path.hit")],
    rerender: (next) => {
      rerender(<ProfileDrawing {...next} />);
    },
  };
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
      "Molding profile: FILLET, REVERSE OGEE with FILLET",
    );
    expect(svg.querySelector(".wood")).not.toBeNull();
    expect(labels(svg)).toEqual(["1 F", "2 R", "3 F"]);
    expect(segClasses(svg)).toEqual(["seg", "seg selected", "seg"]);
    expect(svg.querySelectorAll("rect.select-box")).toHaveLength(1);
  });

  it("colors elements by the cut check", () => {
    const none = { ...DEFAULT_KIT, hr: [] };
    expect(segClasses(setup({ kit: none, selected: undefined }).svg)).toContain("seg err");
  });

  it("leaves the colors off when the check is off, and boxes nothing without a selection", () => {
    const none = { ...DEFAULT_KIT, hr: [] };
    const { svg } = setup({ kit: none, selected: undefined, checkOn: false });
    expect(segClasses(svg)).toEqual(["seg", "seg", "seg"]);
    expect(svg.querySelector("rect.select-box")).toBeNull();
  });

  it("draws no elements before the analysis catches up", () => {
    expect(setup({ analysed: [] }).svg.querySelectorAll("path.seg")).toHaveLength(0);
  });

  it("zooms with the scale slider", () => {
    const { dispatch } = setup();
    fireEvent.change(screen.getByRole("slider"), { target: { value: "128" } });
    expect(dispatch).toHaveBeenCalledWith({ type: "zoom", ppi: 128 });
  });
});

describe("ProfileDrawing moving along the profile", () => {
  it("shows the profile rebuilt with the element in place, and applies it on release", () => {
    const { dispatch, svg, hits } = setup();
    fireEvent.pointerDown(hits()[2] as SVGPathElement, {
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
    expect(dispatch).toHaveBeenLastCalledWith({ type: "place", from: 2, slot: 0 });
    expect(labels(svg)).toEqual(["1 F", "2 R", "3 F"]);
  });

  it("only selects when the pointer doesn't move", () => {
    const { dispatch, svg, hits } = setup();
    fireEvent.pointerDown(hits()[0] as SVGPathElement, { button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerUp(svg);
    expect(dispatch).toHaveBeenCalledTimes(1);
  });

  it("ignores other buttons and moves without a press", () => {
    const { dispatch, svg, hits } = setup();
    fireEvent.pointerDown(hits()[0] as SVGPathElement, { button: 2 });
    fireEvent.pointerDown(svg, { button: 2 });
    fireEvent.pointerMove(svg, { clientX: px(2), clientY: 180 });
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("deselects when an empty spot is clicked", () => {
    const { dispatch, svg } = setup();
    fireEvent.pointerDown(svg.querySelector("path.wood") as SVGPathElement, { button: 0 });
    expect(dispatch).toHaveBeenCalledWith({ type: "deselect" });
  });

  it("puts everything back when the drag is cancelled", () => {
    const { dispatch, svg, hits } = setup();
    fireEvent.pointerDown(hits()[2] as SVGPathElement, { button: 0, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(svg, { clientX: px(2), clientY: 0 });
    fireEvent.pointerCancel(svg);
    expect(labels(svg)).toEqual(["1 F", "2 R", "3 F"]);
    fireEvent.pointerUp(svg);
    expect(dispatch).toHaveBeenCalledTimes(1);
  });

  it("stops a drag whose element has gone", () => {
    const t = setup({ selected: undefined });
    fireEvent.pointerDown(t.hits()[2] as SVGPathElement, { button: 0, clientX: 0, clientY: 0 });
    t.rerender({ ...t, els: START.slice(0, 1) });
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
    expect(dispatch).toHaveBeenCalledWith({ type: "insert", elementType: "bead", index: 0 });
    expect(drag.current).toBeUndefined();
    expect(labels(svg)).toEqual(["1 F", "2 R", "3 F"]);
  });

  it("shows a dragged card in place and places it on drop", () => {
    const { dispatch, drag, svg } = setup();
    drag.current = { kind: "palette", elementType: "bead" };
    fireEvent.dragOver(svg, { clientX: px(-0.2), clientY: 100 });
    drag.current = { kind: "sequence", index: 0 };
    fireEvent.dragOver(svg, { clientX: px(-0.2), clientY: 100 });
    expect(labels(svg)).toEqual(["1 R", "2 F", "3 dF"]);
    fireEvent.drop(svg);
    expect(dispatch).toHaveBeenCalledWith({ type: "place", from: 0, slot: 2 });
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
    const { svg, hits } = setup();
    fireEvent.pointerDown(hits()[2] as SVGPathElement, { button: 0, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(svg, { clientX: px(2), clientY: 0 });
    fireEvent.dragLeave(svg, { relatedTarget: null });
    expect(labels(svg)).toEqual(["1 F", "2 dF", "3 R"]);
  });
});

describe("ProfileDrawing steps and handles", () => {
  it("sets the step when an element is dragged up or down", () => {
    const { dispatch, svg, hits } = setup();
    fireEvent.pointerDown(hits()[2] as SVGPathElement, { button: 0, clientX: 100, clientY: 200 });
    fireEvent.pointerMove(svg, { clientX: 101, clientY: 170 });
    expect(dispatch).toHaveBeenLastCalledWith({ type: "update", id: 3, patch: { step: 0.25 } });
    fireEvent.pointerUp(svg);
    expect(dispatch).not.toHaveBeenCalledWith(expect.objectContaining({ type: "place" }));
  });

  it("starts a new undo step when a handle is pressed", () => {
    const { dispatch, svg } = setup();
    fireEvent.pointerDown(svg.querySelector("rect.handle-w") as SVGRectElement, { button: 0 });
    expect(dispatch).toHaveBeenLastCalledWith({ type: "checkpoint" });
  });

  it("gives the selected element width and height handles", () => {
    const { svg } = setup();
    expect(svg.querySelector("rect.handle-w")).not.toBeNull();
    expect(svg.querySelector("rect.handle-h")).not.toBeNull();
  });

  it("resizes with the width handle, keeping proportions with Shift or ⌘", () => {
    const { dispatch, svg } = setup();
    fireEvent.pointerDown(svg.querySelector("rect.handle-w") as SVGRectElement, {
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

  it("resizes with the height handle in the direction its height grows", () => {
    const { dispatch, svg } = setup();
    fireEvent.pointerDown(svg.querySelector("rect.handle-h") as SVGRectElement, {
      button: 0,
      clientX: 0,
      clientY: 0,
    });
    fireEvent.pointerMove(svg, { clientX: 0, clientY: -25 });
    expect(dispatch).toHaveBeenLastCalledWith({ type: "update", id: 2, patch: { h: 0.75 } });
  });

  it("grows a depth downward", () => {
    const flute = createElements([{ type: "flute", h: 0.25 }]);
    const { dispatch, svg } = setup({ els: flute, selected: 1 });
    fireEvent.pointerDown(svg.querySelector("rect.handle-h") as SVGRectElement, {
      button: 0,
      clientX: 0,
      clientY: 0,
    });
    fireEvent.pointerMove(svg, { clientX: 0, clientY: 25 });
    expect(dispatch).toHaveBeenLastCalledWith({ type: "update", id: 1, patch: { h: 0.5 } });
  });

  it("ignores other buttons on a handle", () => {
    const { dispatch, svg } = setup();
    fireEvent.pointerDown(svg.querySelector("rect.handle-w") as SVGRectElement, { button: 2 });
    fireEvent.pointerMove(svg, { clientX: 25, clientY: 0 });
    expect(dispatch).not.toHaveBeenCalled();
  });
});
