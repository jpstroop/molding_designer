import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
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
    dragGhost(of, 110, 60);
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
    const ghost = dragGhost(tile(), 110, 60);
    ghost.moveTo(300, 200);
    expect(ghostOf().style.transform).toBe("translate(290px, 190px)");
    ghost.remove();
    expect(document.querySelector(".drag-ghost")).toBeNull();
  });
});
