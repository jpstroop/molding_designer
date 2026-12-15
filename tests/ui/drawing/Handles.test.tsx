import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { ProfileElementInput } from "../../../src/core/element";
import { createElement } from "../../../src/core/element";
import { HandleReach } from "../../../src/ui/drawing/Handles";
import { Handles } from "../../../src/ui/drawing/Handles";
import { gripResize } from "../../../src/ui/drawing/Handles";
import { queryEvery } from "../../support/queries";
import { queryRequired } from "../../support/queries";

const BOX = { x0: 10, y0: 20, x1: 110, y1: 70 };

function handles(
  input: ProfileElementInput,
  down: boolean | undefined,
  reach = false,
): {
  svg: SVGSVGElement;
  onStart: ReturnType<typeof vi.fn>;
} {
  const onStart = vi.fn();
  const { container } = render(
    <svg>
      {reach ? (
        <HandleReach e={createElement(input, 1)} down={down} box={BOX} onStart={onStart} />
      ) : (
        <Handles e={createElement(input, 1)} down={down} box={BOX} onStart={onStart} />
      )}
    </svg>,
  );
  return { svg: queryRequired(container, "svg", SVGSVGElement), onStart };
}

function at(svg: SVGSVGElement, name: string): ReadonlyArray<string | null> {
  const r = svg.querySelector(`rect.handle-${name}`);
  return [r?.getAttribute("x") ?? null, r?.getAttribute("y") ?? null];
}

describe("Handles", () => {
  it("puts handles on the sides that move and the corner between them", () => {
    const { svg, onStart } = handles({ type: "ovolo" }, true);
    expect(svg.querySelectorAll("rect.handle")).toHaveLength(3);
    expect(at(svg, "right")).toEqual(["105", "40"]);
    expect(at(svg, "bottom")).toEqual(["55", "65"]);
    expect(at(svg, "bottom-right")).toEqual(["105", "65"]);
    fireEvent.pointerDown(queryRequired(svg, "rect.handle-bottom-right", SVGElement));
    expect(onStart).toHaveBeenLastCalledWith({ sx: 1, sy: 1 }, expect.anything());
    expect(svg.querySelector("rect.handle-bottom-right title")?.textContent).toMatch(/proportions/);
    expect(svg.querySelector("rect.handle-right title")?.textContent).toMatch(/the width/);
    expect(svg.querySelector("rect.handle-bottom title")?.textContent).toMatch(/the height/);
  });

  it("has nothing more to press than the handles themselves", () => {
    expect(handles({ type: "ovolo" }, true).svg.querySelector("rect.handle-reach")).toBeNull();
  });

  it("puts them on the top for an element that grows upward", () => {
    const { svg } = handles({ type: "bead" }, false);
    expect([...svg.querySelectorAll("rect.handle")].map((r) => r.getAttribute("class"))).toEqual([
      "handle handle-right",
      "handle handle-top",
      "handle handle-top-right",
    ]);
    expect(at(svg, "top-right")).toEqual(["105", "15"]);
  });

  it("has only a side handle when which way the element grows isn't known", () => {
    const { svg } = handles({ type: "ovolo" }, undefined);
    expect(queryEvery(svg, "rect.handle", SVGElement).map((r) => r.getAttribute("class"))).toEqual([
      "handle handle-right",
    ]);
  });

  it("has only a side handle for an element without a height", () => {
    const { svg } = handles({ type: "fillet" }, true);
    expect([...svg.querySelectorAll("rect.handle")].map((r) => r.getAttribute("class"))).toEqual([
      "handle handle-right",
    ]);
  });
});

describe("HandleReach", () => {
  it("gives each handle a finger-sized square to press, and nothing else", () => {
    const { svg, onStart } = handles({ type: "ovolo" }, true, true);
    expect([...svg.querySelectorAll("rect")].map((r) => r.getAttribute("class"))).toEqual([
      "handle-reach handle-reach-right",
      "handle-reach handle-reach-bottom",
      "handle-reach handle-reach-bottom-right",
    ]);
    const reach = queryRequired(svg, "rect.handle-reach-bottom-right", SVGElement);
    expect(["x", "y", "width", "height"].map((a) => reach.getAttribute(a))).toEqual([
      "88",
      "48",
      "44",
      "44",
    ]);
    expect(reach.querySelector("title")).toBeNull();
    fireEvent.pointerDown(reach);
    expect(onStart).toHaveBeenLastCalledWith({ sx: 1, sy: 1 }, expect.anything());
    fireEvent.pointerDown(queryRequired(svg, "rect.handle-reach-right", SVGElement));
    expect(onStart).toHaveBeenLastCalledWith({ sx: 1, sy: 0 }, expect.anything());
  });

  it("has only the side handle's square for an element without a height", () => {
    const { svg } = handles({ type: "fillet" }, true, true);
    expect([...svg.querySelectorAll("rect")].map((r) => r.getAttribute("class"))).toEqual([
      "handle-reach handle-reach-right",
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
    expect(gripResize({ sx: 1, sy: 0 }, -10, 0, false).delta).toBe(-10);
    expect(gripResize({ sx: 0, sy: -1 }, 0, -8, true)).toEqual({
      axis: "h",
      delta: 8,
      keepRatio: true,
    });
    expect(gripResize({ sx: 0, sy: 1 }, 0, -8, false).delta).toBe(-8);
  });

  it("follows the larger movement from a corner, keeping the proportions", () => {
    expect(gripResize({ sx: 1, sy: -1 }, 12, -5, false)).toEqual({
      axis: "w",
      delta: 12,
      keepRatio: true,
    });
    expect(gripResize({ sx: 1, sy: 1 }, 2, 5, false)).toEqual({
      axis: "h",
      delta: 5,
      keepRatio: true,
    });
  });
});
