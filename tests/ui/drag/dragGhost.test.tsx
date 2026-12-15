import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { Outline } from "../../../src/ui/drag/dragGhost";
import { dragGhost } from "../../../src/ui/drag/dragGhost";
import { queryRequired } from "../../support/queries";

function tile(): Element {
  document.body.innerHTML = `
    <div id="grid"><button id="tile" class="palette-item"><span id="label">Bead</span></button></div>`;
  const el = queryRequired(document, "#tile", Element);
  Object.defineProperty(el, "getBoundingClientRect", {
    value: () => ({ left: 100, top: 50, width: 120, height: 44 }),
  });
  return el;
}

function ghostOf(): HTMLElement {
  return queryRequired(document, ".drag-ghost", HTMLElement);
}

describe("dragGhost", () => {
  it("puts a copy of what is dragged beside it, as wide, hidden and without its ids", () => {
    const of = tile();
    dragGhost(of, 110, 60, undefined);
    const ghost = ghostOf();
    expect(of.nextElementSibling).toBe(ghost);
    expect(ghost.getAttribute("aria-hidden")).toBe("true");
    expect(ghost.style.width).toBe("120px");
    expect(ghost.textContent).toBe("Bead");
    expect(ghost.querySelector(".palette-item")).not.toBeNull();
    expect(ghost.querySelectorAll("[id]")).toHaveLength(0);
    expect(document.querySelectorAll("#tile, #label")).toHaveLength(2);
  });

  it("follows the pointer, held where it was grabbed, until it is removed", () => {
    const ghost = dragGhost(tile(), 110, 60, undefined);
    ghost.moveTo(300, 200);
    expect(ghostOf().style.transform).toBe("translate(290px, 190px)");
    ghost.remove();
    expect(document.querySelector(".drag-ghost")).toBeNull();
  });

  const OUTLINE: Outline = {
    d: "M10 20 L50 20",
    box: { x0: 10, y0: 20, x1: 50, y1: 30 },
    hold: [30, 25],
  };

  function shape(): SVGSVGElement {
    return queryRequired(ghostOf(), "svg", SVGSVGElement);
  }

  it("shows an outline in its box, held where it is held, without copying what is dragged", () => {
    const of = tile();
    const clone = vi.spyOn(of, "cloneNode");
    const ghost = dragGhost(of, 110, 60, OUTLINE);
    expect(clone).not.toHaveBeenCalled();
    expect(ghostOf().className).toBe("drag-ghost outline");
    expect(ghostOf().style.width).toBe("");
    const svg = shape();
    expect([svg.getAttribute("width"), svg.getAttribute("height")]).toEqual(["40", "10"]);
    expect(svg.getAttribute("viewBox")).toBe("10 20 40 10");
    expect(svg.querySelector("path")?.getAttribute("d")).toBe("M10 20 L50 20");
    expect(svg.querySelector("path")?.getAttribute("class")).toBe("seg lifted");
    ghost.moveTo(300, 200);
    expect(ghostOf().style.transform).toBe("translate(280px, 195px)");
  });

  it("wears an outline in place of the copy, and the copy again, where the pointer is", () => {
    const ghost = dragGhost(tile(), 110, 60, undefined);
    ghost.moveTo(300, 200);
    ghost.wear(OUTLINE);
    expect(ghostOf().querySelector(".palette-item")).toBeNull();
    expect(ghostOf().style.transform).toBe("translate(280px, 195px)");
    ghost.wear(undefined);
    expect(ghostOf().className).toBe("drag-ghost");
    expect(ghostOf().style.width).toBe("120px");
    expect(ghostOf().querySelector("svg")).toBeNull();
    expect(ghostOf().style.transform).toBe("translate(290px, 190px)");
  });

  it("keeps what it shows for the same outline, and changes it for another", () => {
    const ghost = dragGhost(tile(), 110, 60, OUTLINE);
    const first = shape();
    ghost.wear({ ...OUTLINE, hold: [30, 25] });
    expect(shape()).toBe(first);
    ghost.wear({ ...OUTLINE, hold: [30, 26] });
    expect(shape()).not.toBe(first);
    const second = shape();
    ghost.wear({ ...OUTLINE, hold: [31, 26] });
    expect(shape()).not.toBe(second);
    const third = shape();
    ghost.wear({ ...OUTLINE, d: "M0 0", hold: [31, 26] });
    expect(shape()).not.toBe(third);
    ghost.wear(undefined);
    ghost.wear(undefined);
    expect(ghostOf().querySelectorAll(".palette-item")).toHaveLength(1);
  });
});
