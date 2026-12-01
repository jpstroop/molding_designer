import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { ElementInput } from "../../../src/core/element";
import { createElement } from "../../../src/core/element";
import { Handles } from "../../../src/ui/drawing/Handles";

const BOX = { x0: 10, y0: 20, x1: 110, y1: 70 };

function handles(
  input: ElementInput,
  mirrored = false,
): {
  svg: SVGSVGElement;
  onStart: ReturnType<typeof vi.fn>;
} {
  const onStart = vi.fn();
  const { container } = render(
    <svg>
      <Handles e={createElement(input, 1)} box={BOX} mirrored={mirrored} onStart={onStart} />
    </svg>,
  );
  return { svg: container.querySelector("svg") as SVGSVGElement, onStart };
}

describe("Handles", () => {
  it("puts the width handle on the right side and the height handle at the bottom", () => {
    const { svg, onStart } = handles({ type: "ovolo" });
    const w = svg.querySelector("rect.handle-w") as SVGRectElement;
    const h = svg.querySelector("rect.handle-h") as SVGRectElement;
    expect([w.getAttribute("x"), w.getAttribute("y")]).toEqual(["105", "40"]);
    expect([h.getAttribute("x"), h.getAttribute("y")]).toEqual(["55", "65"]);
    fireEvent.pointerDown(w);
    expect(onStart).toHaveBeenLastCalledWith({ axis: "w" }, expect.anything());
    fireEvent.pointerDown(h);
    expect(onStart).toHaveBeenLastCalledWith({ axis: "h" }, expect.anything());
  });

  it("puts the height handle at the bottom for a depth too", () => {
    expect(handles({ type: "flute" }).svg.querySelector("rect.handle-h")?.getAttribute("y")).toBe(
      "65",
    );
  });

  it("puts the width handle on the left side of a mirrored element", () => {
    const { svg } = handles({ type: "ovolo" }, true);
    expect(svg.querySelector("rect.handle-w")?.getAttribute("x")).toBe("5");
  });

  it("has only a width handle for a fillet", () => {
    const { svg } = handles({ type: "fillet" });
    expect(svg.querySelectorAll("rect.handle")).toHaveLength(1);
  });
});
