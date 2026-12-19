import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { line } from "../../../src/core/geometry/primitives";
import type { ElementMark } from "../../../src/ui/drawing/drawnElements";
import type { ElementLabel } from "../../../src/ui/drawing/ElementPath";
import { ElementPath } from "../../../src/ui/drawing/ElementPath";
import { runData } from "../../../src/core/geometry/svgPath";
import { queryRequired } from "../../support/queries";

const PRIMS = [line([0, 0], [1, 0])];

const BOX = { x0: 40, y0: 78, x1: 60, y1: 93 };
const LABEL: ElementLabel = {
  text: "1 F",
  place: { at: [50, 90], size: 12, box: BOX, lead: undefined },
};
const LED: ElementLabel = {
  text: "1 F",
  place: { at: [70, 75], size: 13, box: BOX, lead: { x1: 70, y1: 80, x2: 50, y2: 98 } },
};

function draw(
  mark: ElementMark | undefined,
  pressable = true,
  coarse = false,
  labelled: { readonly label?: ElementLabel | undefined } = { label: LABEL },
): { svg: SVGSVGElement; onPress: ReturnType<typeof vi.fn> } {
  const onPress = vi.fn();
  const { container } = render(
    <svg>
      <ElementPath
        d={runData({ scale: 100, ox: 0, oy: 100 }, PRIMS)}
        label={labelled.label}
        mark={mark}
        coarse={coarse}
        onPress={pressable ? onPress : undefined}
      />
    </svg>,
  );
  return { svg: queryRequired(container, "svg", SVGSVGElement), onPress };
}

function classes(svg: SVGSVGElement): ReadonlyArray<string | null> {
  return [
    svg.querySelector("path")?.getAttribute("class") ?? null,
    svg.querySelector("text")?.getAttribute("class") ?? null,
  ];
}

describe("ElementPath", () => {
  it("draws the outline, the hit area and the label", () => {
    const { svg, onPress } = draw(undefined);
    expect(svg.querySelector("path")?.getAttribute("d")).toBe("M0.00 100.00 L100.00 100.00");
    expect(svg.querySelector("text")?.textContent).toBe("1 F");
    expect(svg.querySelector("text")?.getAttribute("x")).toBe("50");
    expect(svg.querySelector("text")?.getAttribute("y")).toBe("90");
    expect(svg.querySelector("text")?.getAttribute("font-size")).toBe("12");
    expect(svg.querySelector("line")).toBeNull();
    fireEvent.pointerDown(queryRequired(svg, "path.hit", SVGElement));
    expect(onPress).toHaveBeenCalled();
  });

  it("draws a label that moved away where it is placed, with its leader line", () => {
    const { svg } = draw("selected", true, false, { label: LED });
    const text = queryRequired(svg, "text.elabel", SVGElement);
    expect(["x", "y", "font-size"].map((a) => text.getAttribute(a))).toEqual(["70", "75", "13"]);
    const lead = queryRequired(svg, "line.elead.selected", SVGElement);
    expect(["x1", "y1", "x2", "y2"].map((a) => lead.getAttribute(a))).toEqual([
      "70",
      "80",
      "50",
      "98",
    ]);
    expect(
      draw(undefined, false, false, { label: LED })
        .svg.querySelector("line")
        ?.getAttribute("class"),
    ).toBe("elead mirror");
  });

  it("draws no label without one", () => {
    const { svg } = draw(undefined, true, false, {});
    expect(svg.querySelector("text")).toBeNull();
    expect(svg.querySelector("line")).toBeNull();
  });

  it("widens the hit area for a coarse pointer", () => {
    const width = (svg: SVGSVGElement): string | null =>
      svg.querySelector("path.hit")?.getAttribute("stroke-width") ?? null;
    expect(width(draw(undefined).svg)).toBe("18");
    expect(width(draw(undefined, true, true).svg)).toBe("32");
  });

  it("draws an element plainly, selected, lifted, or as the gap it leaves when carried", () => {
    expect(classes(draw(undefined).svg)).toEqual(["seg", "elabel"]);
    expect(classes(draw("selected").svg)).toEqual(["seg selected", "elabel selected"]);
    expect(classes(draw("lifted").svg)).toEqual(["seg lifted", "elabel lifted"]);
    expect(classes(draw("carried").svg)).toEqual(["seg carried", "elabel carried"]);
  });

  it("draws a mirrored copy lighter, with nothing to press", () => {
    const { svg } = draw(undefined, false);
    expect(classes(svg)).toEqual(["seg mirror", "elabel mirror"]);
    expect(svg.querySelector("path.hit")).toBeNull();
    expect(classes(draw("carried", false).svg)).toEqual(["seg carried", "elabel carried"]);
  });
});
