import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { CutLevel } from "../../../src/core/cutcheck/assess";
import { line } from "../../../src/core/geometry/primitives";
import { ElementPath } from "../../../src/ui/drawing/ElementPath";
import { runData } from "../../../src/core/geometry/svgPath";

const PRIMS = [line([0, 0], [1, 0])];

function draw(
  selected: boolean,
  level: CutLevel,
): { svg: SVGSVGElement; onPress: ReturnType<typeof vi.fn> } {
  const onPress = vi.fn();
  const { container } = render(
    <svg>
      <ElementPath
        d={runData({ scale: 100, ox: 0, oy: 100 }, PRIMS)}
        span={{ lo: 0, hi: 1, mid: 0.5, top: 0, bottom: 0 }}
        frame={{ scale: 100, ox: 0, oy: 100 }}
        index={0}
        code="F"
        selected={selected}
        level={level}
        onPress={onPress}
      />
    </svg>,
  );
  return { svg: container.querySelector("svg") as SVGSVGElement, onPress };
}

function classes(svg: SVGSVGElement): ReadonlyArray<string | null> {
  return [
    svg.querySelector("path")?.getAttribute("class") ?? null,
    svg.querySelector("text")?.getAttribute("class") ?? null,
  ];
}

describe("ElementPath", () => {
  it("draws the outline, the hit area and the label", () => {
    const { svg, onPress } = draw(false, "ok");
    expect(svg.querySelector("path")?.getAttribute("d")).toBe("M0.00 100.00 L100.00 100.00");
    expect(svg.querySelector("text")?.textContent).toBe("1 F");
    expect(svg.querySelector("text")?.getAttribute("x")).toBe("50");
    fireEvent.pointerDown(svg.querySelector("path.hit") as SVGPathElement);
    expect(onPress).toHaveBeenCalled();
  });

  it("draws an ok element plainly", () => {
    expect(classes(draw(false, "ok").svg)).toEqual(["seg", "elabel"]);
  });

  it("colors a warning", () => {
    expect(classes(draw(false, "warn").svg)).toEqual(["seg warn", "elabel warn"]);
  });

  it("colors the selection over a level", () => {
    expect(classes(draw(true, "err").svg)).toEqual(["seg selected", "elabel selected"]);
  });
});
