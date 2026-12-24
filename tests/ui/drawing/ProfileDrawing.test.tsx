import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { createElements } from "../../../src/core/element";
import { toScreen } from "../../../src/core/geometry/svgPath";
import { profileFromCode } from "../../../src/core/naming/fromCode";
import { ONE_SIDED } from "../../../src/core/sides";
import { SCREEN_LAYOUT } from "../../../src/ui/drawing/screenLayout";
import { viewport } from "../../../src/ui/drawing/viewport";
import { ZOOM } from "../../../src/ui/drawing/viewport";
import { describeProfile } from "../../../src/ui/state/profileDescription";
import { handleAt } from "../../support/profileDrawing";
import { labels } from "../../support/profileDrawing";
import { PPI } from "../../support/profileDrawing";
import { props } from "../../support/profileDrawing";
import { segClasses } from "../../support/profileDrawing";
import { setup } from "../../support/profileDrawing";
import { nth } from "../../support/queries";
import { queryEvery } from "../../support/queries";
import { queryRequired } from "../../support/queries";

function panelOrder(): ReadonlyArray<string> {
  const panel = screen.getByRole("region", { name: "Profile" });
  return [...panel.children].map((c) => c.className || c.textContent.toLowerCase());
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
