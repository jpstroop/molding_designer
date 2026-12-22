import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ProfileElement } from "../../src/core/element";
import { createElements } from "../../src/core/element";
import { duplicateElement } from "../../src/core/sequence";
import { insertElement } from "../../src/core/sequence";
import { moveElement } from "../../src/core/sequence";
import { nextId } from "../../src/core/sequence";
import { placeElement } from "../../src/core/sequence";
import { removeElement } from "../../src/core/sequence";
import { updateElement } from "../../src/core/sequence";
import { nth } from "../support/queries";

const ABC = createElements([{ type: "fillet" }, { type: "ovolo" }, { type: "cove" }]);

function types(elements: ReadonlyArray<ProfileElement>): ReadonlyArray<string> {
  return elements.map((e) => e.type);
}

describe("nextId", () => {
  it("is one past the largest id, or 1 for an empty sequence", () => {
    expect(nextId(ABC)).toBe(4);
    expect(nextId([])).toBe(1);
    expect(nextId([{ ...nth(ABC, 0), id: 9 }, nth(ABC, 1)])).toBe(10);
    expect(nextId(ABC, [{ ...nth(ABC, 0), id: 7 }])).toBe(8);
    expect(nextId()).toBe(1);
  });
});

describe("insertElement", () => {
  it("takes the new element's id from the caller", () => {
    expect(insertElement(ABC, "bead", 0, 42).selected).toBe(42);
    expect(duplicateElement(ABC, 0, 43).selected).toBe(43);
  });

  it("inserts a default element and selects it", () => {
    const out = insertElement(ABC, "bead", 1);
    expect(types(out.elements)).toEqual(["fillet", "bead", "ovolo", "cove"]);
    expect(out.selected).toBe(4);
    expect(out.elements[1]?.w).toBe(0.25);
  });

  it("clamps the index", () => {
    expect(types(insertElement(ABC, "bead", 9).elements).at(-1)).toBe("bead");
    expect(types(insertElement(ABC, "bead", -1).elements)[0]).toBe("bead");
  });
});

describe("moveElement", () => {
  it("moves toward the inner side and toward the edge as the card buttons do", () => {
    expect(types(moveElement(ABC, 1, 0))).toEqual(["ovolo", "fillet", "cove"]);
    expect(types(moveElement(ABC, 1, 3))).toEqual(["fillet", "cove", "ovolo"]);
  });

  it("puts an element at the board edge and clamps past either end", () => {
    expect(types(moveElement(ABC, 0, 3))).toEqual(["ovolo", "cove", "fillet"]);
    expect(types(moveElement(ABC, 0, 9))).toEqual(["ovolo", "cove", "fillet"]);
    expect(types(moveElement(ABC, 0, -1))).toEqual(["fillet", "ovolo", "cove"]);
  });

  it("ignores an out-of-range source", () => {
    expect(moveElement(ABC, 5, 0)).toBe(ABC);
  });

  it("returns the same sequence when the element is dropped in its own place", () => {
    expect(moveElement(ABC, 1, 1)).toBe(ABC);
    expect(moveElement(ABC, 1, 2)).toBe(ABC);
    expect(moveElement(ABC, 2, 9)).toBe(ABC);
  });
});

describe("placeElement", () => {
  it("places among the remaining elements and selects the moved one", () => {
    const out = placeElement(ABC, 0, 2);
    expect(types(out.elements)).toEqual(["ovolo", "cove", "fillet"]);
    expect(out.selected).toBe(1);
    expect(types(placeElement(ABC, 2, 0).elements)).toEqual(["cove", "fillet", "ovolo"]);
    expect(types(placeElement(ABC, 2, 9).elements)).toEqual(["fillet", "ovolo", "cove"]);
  });

  it("ignores an out-of-range source", () => {
    expect(placeElement(ABC, -1, 0)).toEqual({ elements: ABC, selected: undefined });
  });

  it("returns the same sequence when the element is put back in its own place", () => {
    expect(placeElement(ABC, 1, 1).elements).toBe(ABC);
    expect(placeElement(ABC, 2, 9)).toEqual({ elements: ABC, selected: 3 });
    expect(placeElement(ABC, 2, 9).elements).toBe(ABC);
  });
});

describe("duplicateElement", () => {
  it("copies an element to its board-edge side with a new id", () => {
    const out = duplicateElement(ABC, 1);
    expect(types(out.elements)).toEqual(["fillet", "ovolo", "ovolo", "cove"]);
    expect(out.elements[2]).toEqual({ ...ABC[1], id: 4 });
    expect(out.selected).toBe(4);
  });

  it("ignores an out-of-range index", () => {
    expect(duplicateElement(ABC, 3)).toEqual({ elements: ABC, selected: undefined });
  });
});

describe("removeElement", () => {
  it("removes the element and selects nothing", () => {
    expect(removeElement(ABC, 2)).toEqual({ elements: [ABC[0], ABC[2]], selected: undefined });
    expect(removeElement([nth(ABC, 0)], 1)).toEqual({
      elements: [],
      selected: undefined,
    });
  });

  it("ignores an unknown id", () => {
    expect(removeElement(ABC, 9).elements).toBe(ABC);
  });
});

describe("updateElement", () => {
  it("patches only the element with the id, keeping its modifier valid", () => {
    const out = updateElement(ABC, 2, { w: 0.5, mod: "back" });
    expect(out[1]).toEqual({ ...ABC[1], w: 0.5, mod: "back" });
    expect(out[0]).toBe(ABC[0]);
    expect(updateElement(ABC, 1, { mod: "back" })[0]?.mod).toBeUndefined();
  });

  it("gives the same sequence back when no element has the id", () => {
    expect(updateElement(ABC, 99, { w: 1 })).toBe(ABC);
  });

  it("gives the same sequence back when the patch changes nothing", () => {
    expect(updateElement(ABC, 1, { w: nth(ABC, 0).w })).toBe(ABC);
  });
});
