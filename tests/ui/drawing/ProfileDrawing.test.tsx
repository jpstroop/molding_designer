import { act } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { Mock } from "vitest";
import type { ProfileElement } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import { toScreen } from "../../../src/core/geometry/svgPath";
import { profileFromCode } from "../../../src/core/naming/fromCode";
import type { DragChannel } from "../../../src/ui/drag/dragChannel";
import type { DropTarget } from "../../../src/ui/drawing/dropTarget";
import { dropTarget } from "../../../src/ui/drawing/dropTarget";
import { ProfileDrawing } from "../../../src/ui/drawing/ProfileDrawing";
import type { DesignerAction } from "../../../src/ui/state/designer";
import type { RightSide } from "../../../src/core/sides";
import { CENTER_ID } from "../../../src/core/sides";
import { NO_CENTER } from "../../../src/core/sides";
import { ONE_SIDED } from "../../../src/core/sides";
import { patchCenter } from "../../../src/core/sides";
import { describeProfile } from "../../../src/ui/state/profileDescription";
import { EMPTY_HISTORY } from "../../../src/ui/state/history";
import { START } from "../../../src/ui/state/sample";
import { viewport } from "../../../src/ui/drawing/viewport";
import { ZOOM } from "../../../src/ui/drawing/viewport";
import { SCREEN_LAYOUT } from "../../../src/ui/drawing/screenLayout";
import { mediaQuery } from "../../support/mediaQuery";
import { COARSE_POINTER } from "../../../src/ui/events/useCoarsePointer";
import { nth } from "../../support/queries";
import { queryEvery } from "../../support/queries";
import { queryRequired } from "../../support/queries";
import { required } from "../../support/queries";
import { adjusting } from "../../support/designer";
import { renderInDesigner } from "../../support/designer";
import { letGo } from "../../support/dragging";
import { moveOver } from "../../support/dragging";
import { press } from "../../support/dragging";
import { touch } from "../../support/touches";

const PPI = 100;
const FRAME = viewport({ width: 0, depth: 0, endY: 0, rise: 0 }, PPI, false).frame;

function px(x: number): number {
  return FRAME.ox + x * FRAME.scale;
}

interface Options {
  readonly left?: ReadonlyArray<ProfileElement>;
  readonly selected?: number | undefined;
  readonly right?: RightSide;
  readonly ppi?: number;
  readonly summary?: ReactNode;
}

type Props = Parameters<typeof ProfileDrawing>[0];

function props(o: Options = {}): Props {
  return {
    profile: { left: o.left ?? START, right: o.right ?? ONE_SIDED },
    selected: "selected" in o ? o.selected : START[1]?.id,
    ppi: o.ppi ?? PPI,
    history: EMPTY_HISTORY,
    actions: null,
    summary: o.summary ?? null,
  };
}

function hover(drag: DragChannel, over: Element | null, x: number): void {
  act(() => {
    drag.over(over, x, 100);
  });
}

function dropIt(drag: DragChannel): void {
  act(() => {
    drag.drop();
  });
}

function setup(o: Options = {}): Props & {
  dispatch: Mock<(action: DesignerAction) => void>;
  drag: DragChannel;
  svg: SVGSVGElement;
  hits: () => ReadonlyArray<SVGElement>;
  hit: (index: number) => SVGElement;
  target: DropTarget;
  rerender: (next: Props) => void;
} {
  const p = props(o);
  const { dispatch, drag, rerender } = renderInDesigner(<ProfileDrawing {...p} />);
  const svg = required(screen.getByRole("img", { name: /^Molding profile: / }), SVGSVGElement);
  const hits = (): ReadonlyArray<SVGElement> => queryEvery(svg, "path.hit", SVGElement);
  return {
    ...p,
    dispatch,
    drag,
    svg,
    hits,
    hit: (index) => nth(hits(), index),
    target: dropTarget(describeProfile(p.profile).board, p.profile, p.ppi),
    rerender: (next): void => {
      rerender(<ProfileDrawing {...next} />);
    },
  };
}

function handleAt(svg: SVGSVGElement, side: string): SVGElement {
  return queryRequired(svg, `rect.handle-${side}`, SVGElement);
}

function markX(svg: SVGSVGElement): number {
  return Number(queryRequired(svg, "line.insert-mark", SVGElement).getAttribute("x1"));
}

function ghostPath(): string | null | undefined {
  return document.querySelector(".drag-ghost.outline path")?.getAttribute("d");
}

function panelOrder(): ReadonlyArray<string> {
  const panel = screen.getByRole("region", { name: "Profile" });
  return [...panel.children].map((c) => c.className || c.textContent.toLowerCase());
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

  it("hides the element ends, chord and numbers, and shows them again", () => {
    const { svg } = setup();
    const box = screen.getByRole("checkbox", { name: "Show ends, chord and numbers" });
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

  it("rings each spot that can't be cut, with the ends shown or hidden, and no feather edge", () => {
    const left = createElements(profileFromCode("FQQF"));
    const { svg, rerender } = setup({ left, selected: undefined });
    const rings = (): ReadonlyArray<SVGElement> => queryEvery(svg, "circle.cut-spot", SVGElement);
    const spot = nth(describeProfile({ left, right: ONE_SIDED }).cutSpots, 0);
    const view = viewport(describeProfile({ left, right: ONE_SIDED }).board, PPI, false);
    const [cx, cy] = toScreen(view.frame, spot.at);
    expect(rings().map((c) => [c.getAttribute("cx"), c.getAttribute("cy")])).toEqual([
      [String(cx), String(cy)],
    ]);
    expect(nth(rings(), 0).getAttribute("r")).toBe(String(SCREEN_LAYOUT.cutSpotRadius));
    fireEvent.click(screen.getByRole("checkbox", { name: "Show ends, chord and numbers" }));
    expect(rings()).toHaveLength(1);
    const beads = createElements(profileFromCode("BB"));
    rerender(props({ left: beads, selected: undefined }));
    expect(describeProfile({ left: beads, right: ONE_SIDED }).cutSpots).not.toHaveLength(0);
    expect(rings()).toHaveLength(0);
  });

  it("keeps the labels of narrow elements apart, led back to their elements", () => {
    const left = createElements(profileFromCode("FQQF"));
    const { svg } = setup({ left, selected: 2, ppi: ZOOM.initial });
    const texts = queryEvery(svg, "text.elabel", SVGElement);
    const xs = texts.map((t) => Number(t.getAttribute("x")));
    expect(texts.map((t) => t.textContent)).toEqual(["1 F", "2 Q", "3 Q", "4 F"]);
    expect(xs.slice(1).every((x, i) => (xs[i] ?? 0) - x > 20)).toBe(true);
    expect(svg.querySelectorAll("line.elead")).toHaveLength(4);
    expect(svg.querySelectorAll("line.elead.selected")).toHaveLength(1);
    const chord = queryRequired(svg, "text.chord-label", SVGElement);
    const handle = handleAt(svg, "bottom-right");
    expect(Number(chord.getAttribute("y")) - SCREEN_LAYOUT.chordLabelSize).toBeGreaterThan(
      Number(handle.getAttribute("y")) + SCREEN_LAYOUT.handleSize,
    );
  });

  it.each([
    ["FQVQF", 1],
    ["FQQQQQQQQF", undefined],
  ])(
    "makes room above and right of the drawing for every label of %s at the least scale",
    (code, selected) => {
      const left = createElements(profileFromCode(code));
      const { svg } = setup({ left, selected, ppi: ZOOM.min });
      const base = viewport(describeProfile({ left, right: ONE_SIDED }).board, ZOOM.min, false);
      const [x, y = 0, width = 0, height = 0] = (svg.getAttribute("viewBox") ?? "")
        .split(" ")
        .map(Number);
      expect([x, svg.getAttribute("width"), svg.getAttribute("height")]).toEqual([
        0,
        `${width}`,
        `${height}`,
      ]);
      expect(height + y).toBe(base.height);
      expect(svg.getAttribute("preserveAspectRatio")).toBe("xMinYMin meet");
      expect(width).toBeGreaterThanOrEqual(base.width);
      expect([y < 0, width > base.width]).not.toEqual([false, false]);
      for (const t of queryEvery(svg, "text.elabel", SVGElement)) {
        expect(Number(t.getAttribute("y")) - SCREEN_LAYOUT.markedLabelSize).toBeGreaterThanOrEqual(
          y,
        );
      }
    },
  );

  it("shows the drawing as it is, with no room around it, when the labels are hidden", () => {
    const { svg } = setup({ left: createElements(profileFromCode("FQVQF")), ppi: ZOOM.min });
    expect(svg.getAttribute("viewBox")?.split(" ")[1]).not.toBe("0");
    fireEvent.click(screen.getByRole("checkbox", { name: "Show ends, chord and numbers" }));
    expect(svg.getAttribute("viewBox")?.split(" ")[1]).toBe("0");
  });

  it("sits the selected element's label a clear gap above its box and handles", () => {
    const [fillet, ...rest] = profileFromCode("FR");
    if (fillet === undefined) throw new Error("FR has no fillet.");
    const left = createElements([{ ...fillet, step: -0.125 }, ...rest]);
    const { svg } = setup({ left, selected: left[0]?.id, ppi: ZOOM.initial });
    const label = queryRequired(svg, "text.elabel.selected", SVGElement);
    const bottom =
      Number(label.getAttribute("y")) +
      SCREEN_LAYOUT.markedLabelSize * SCREEN_LAYOUT.labelDescentEm;
    const tops = [
      Number(queryRequired(svg, "rect.select-box", SVGElement).getAttribute("y")),
      ...queryEvery(svg, "rect.handle", SVGElement).map((h) => Number(h.getAttribute("y"))),
      ...queryEvery(svg, "circle.handle", SVGElement).map(
        (h) => Number(h.getAttribute("cy")) - Number(h.getAttribute("r")),
      ),
    ];
    expect(label.textContent).toBe("1 F");
    expect(svg.querySelector("line.elead")).toBeNull();
    expect(Math.min(...tops) - bottom).toBeCloseTo(SCREEN_LAYOUT.selectedLabelGap);
  });

  it("leads no label away on wide elements", () => {
    const { svg } = setup({ ppi: ZOOM.initial });
    expect(svg.querySelector("line.elead")).toBeNull();
  });

  it("rings the spots on both sides of a mirrored profile", () => {
    const left = createElements(profileFromCode("FQQF"));
    const { svg } = setup({ left, selected: undefined, right: { ...ONE_SIDED, mirror: true } });
    expect(svg.querySelectorAll("circle.cut-spot")).toHaveLength(2);
  });

  it("zooms with the scale slider", () => {
    const { dispatch } = setup();
    fireEvent.change(screen.getByRole("slider"), { target: { value: "128" } });
    expect(dispatch).toHaveBeenCalledWith({ type: "zoom", ppi: 128 });
  });

  it("fits the scale to a narrow canvas", () => {
    const room = vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(1);
    const { dispatch } = setup({ ppi: ZOOM.initial });
    room.mockRestore();
    expect(dispatch.mock.calls).toEqual([[{ type: "fit", ppi: ZOOM.min }]]);
  });

  it("puts the bar, holding the marks checkbox, and summary above the drawing", () => {
    setup({ summary: <p>Summary</p> });
    expect(panelOrder()).toEqual(["bar", "summary", "canvas", "legend"]);
    expect(screen.getByRole("checkbox").closest(".bar")).not.toBeNull();
  });

  it("puts the drawing first, then the marks checkbox and what goes beneath, and keeps it as that changes", () => {
    const { rerender, svg, ...p } = setup({ summary: <p>Summary</p> });
    fireEvent.click(screen.getByRole("checkbox", { name: "Show ends, chord and numbers" }));
    rerender({ ...p, beneath: <p>Beneath</p> });
    expect(panelOrder()).toEqual(["canvas", "marks", "beneath", "bar", "summary", "legend"]);
    expect(screen.getAllByRole("checkbox")).toHaveLength(1);
    expect(screen.getByRole("img", { name: /^Molding profile: / })).toBe(svg);
    expect(labels(svg)).toEqual([]);
    rerender({ ...p, beneath: undefined });
    expect(panelOrder()).toEqual(["bar", "summary", "canvas", "legend"]);
    expect(screen.getByRole("img", { name: /^Molding profile: / })).toBe(svg);
  });
});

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
