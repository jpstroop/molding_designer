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

describe("Handles", () => {
  it("puts the width handle on the right side and the height handle on top for a rise", () => {
    const { svg, onStart } = handles({ type: "ovolo" });
    const w = svg.querySelector("rect.handle-w") as SVGRectElement;
    const h = svg.querySelector("rect.handle-h") as SVGRectElement;
    expect([w.getAttribute("x"), w.getAttribute("y")]).toEqual(["105", "40"]);
    expect([h.getAttribute("x"), h.getAttribute("y")]).toEqual(["55", "15"]);
    fireEvent.pointerDown(w);
    expect(onStart).toHaveBeenLastCalledWith({ axis: "w" }, expect.anything());
    fireEvent.pointerDown(h);
    expect(onStart).toHaveBeenLastCalledWith({ axis: "h", dir: "up" }, expect.anything());
  });

  it("puts the height handle at the bottom for a depth", () => {
    const { svg } = handles({ type: "flute" });
    expect(svg.querySelector("rect.handle-h")?.getAttribute("y")).toBe("65");
  });

  it("has only a width handle for a fillet", () => {
    const { svg } = handles({ type: "fillet" });
    expect(svg.querySelectorAll("rect.handle")).toHaveLength(1);
  });
});
