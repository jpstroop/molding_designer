import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { ElementInput } from "../../../src/core/element";
import { createElement } from "../../../src/core/element";
import { Handles } from "../../../src/ui/drawing/Handles";
import { gripResize } from "../../../src/ui/drawing/Handles";

const BOX = { x0: 10, y0: 20, x1: 110, y1: 70 };

function handles(input: ElementInput): {
  svg: SVGSVGElement;
  onStart: ReturnType<typeof vi.fn>;
} {
  const onStart = vi.fn();
  const { container } = render(
    <svg>
      <Handles e={createElement(input, 1)} box={BOX} onStart={onStart} />
    </svg>,
  );
  return { svg: container.querySelector("svg") as SVGSVGElement, onStart };
}

function at(svg: SVGSVGElement, name: string): ReadonlyArray<string | null> {
  const r = svg.querySelector(`rect.handle-${name}`);
  return [r?.getAttribute("x") ?? null, r?.getAttribute("y") ?? null];
}

describe("Handles", () => {
  it("puts a handle on each side and corner of the box", () => {
    const { svg, onStart } = handles({ type: "ovolo" });
    expect(svg.querySelectorAll("rect.handle")).toHaveLength(8);
    expect(at(svg, "left")).toEqual(["5", "40"]);
    expect(at(svg, "right")).toEqual(["105", "40"]);
    expect(at(svg, "top")).toEqual(["55", "15"]);
    expect(at(svg, "bottom")).toEqual(["55", "65"]);
    expect(at(svg, "top-left")).toEqual(["5", "15"]);
    expect(at(svg, "bottom-right")).toEqual(["105", "65"]);
    fireEvent.pointerDown(svg.querySelector("rect.handle-top-right") as SVGRectElement);
    expect(onStart).toHaveBeenLastCalledWith({ sx: 1, sy: -1 }, expect.anything());
    expect(svg.querySelector("rect.handle-top-right title")?.textContent).toMatch(/proportions/);
    expect(svg.querySelector("rect.handle-left title")?.textContent).toMatch(/the width/);
    expect(svg.querySelector("rect.handle-top title")?.textContent).toMatch(/the height/);
  });

  it("has only the left and right handles for an element without a height", () => {
    const { svg } = handles({ type: "fillet" });
    expect([...svg.querySelectorAll("rect.handle")].map((r) => r.getAttribute("class"))).toEqual([
      "handle handle-left",
      "handle handle-right",
    ]);
  });
});

describe("gripResize", () => {
  it("grows an element when a side handle is dragged out, and shrinks it when dragged in", () => {
    expect(gripResize({ sx: 1, sy: 0 }, 10, 3, false)).toEqual({
      axis: "w",
      delta: 10,
      keepRatio: false,
    });
    expect(gripResize({ sx: -1, sy: 0 }, 10, 0, false).delta).toBe(-10);
    expect(gripResize({ sx: 0, sy: -1 }, 0, -8, true)).toEqual({
      axis: "h",
      delta: 8,
      keepRatio: true,
    });
    expect(gripResize({ sx: 0, sy: 1 }, 0, -8, false).delta).toBe(-8);
  });

  it("follows the larger movement from a corner, keeping the proportions", () => {
    expect(gripResize({ sx: -1, sy: 1 }, -12, 5, false)).toEqual({
      axis: "w",
      delta: 12,
      keepRatio: true,
    });
    expect(gripResize({ sx: -1, sy: 1 }, -2, 5, false)).toEqual({
      axis: "h",
      delta: 5,
      keepRatio: true,
    });
  });
});
