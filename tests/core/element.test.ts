import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { allowedModifiers } from "../../src/core/element";
import { createElement } from "../../src/core/element";
import { createElements } from "../../src/core/element";
import { ELEMENT_TYPES } from "../../src/core/element";
import { hasModifier } from "../../src/core/element";
import { isCitable } from "../../src/core/element";
import { isLyingOgee } from "../../src/core/element";
import { gothicMinHeight } from "../../src/core/element";
import { patchElement } from "../../src/core/element";
import { TYPE_INFO } from "../../src/core/element";
import { isElementType } from "../../src/core/element";

describe("element types", () => {
  it("has thirteen types with distinct letters", () => {
    expect(ELEMENT_TYPES).toHaveLength(13);
    expect(new Set(ELEMENT_TYPES.map((t) => TYPE_INFO[t].code)).size).toBe(13);
  });

  it("limits modifiers per type", () => {
    expect(allowedModifiers("ogee")).toEqual(["back", "lying"]);
    expect(allowedModifiers("astragal")).toEqual(["soft"]);
    expect(allowedModifiers("fillet")).toEqual([]);
  });

  it("knows which types may be left uncited", () => {
    expect(isCitable("fillet")).toBe(true);
    expect(isCitable("bevel")).toBe(true);
    expect(isCitable("bead")).toBe(false);
  });
});

describe("createElement", () => {
  it("fills defaults", () => {
    expect(createElement({ type: "scotia" }, 7)).toEqual({
      id: 7,
      type: "scotia",
      mod: "",
      step: 0,
      cite: true,
      w: 0.5,
      h: 0.1875,
      r: 0.25,
      innerFillet: true,
    });
    expect(createElement({ type: "fillet" }, 1).h).toBe(0);
  });

  it("drops a modifier the type doesn't allow", () => {
    expect(createElement({ type: "bead", mod: "back" }, 1).mod).toBe("");
    expect(createElement({ type: "cove", mod: "back" }, 1).mod).toBe("back");
  });

  it("numbers a profile's elements from 1", () => {
    expect(createElements([{ type: "fillet" }, { type: "bead" }]).map((e) => e.id)).toEqual([1, 2]);
    expect(createElements([{ type: "fillet" }], 5).map((e) => e.id)).toEqual([5]);
  });
});

describe("modifiers", () => {
  it("checks a modifier against the type", () => {
    const cove = createElement({ type: "cove", mod: "back" }, 1);
    expect(hasModifier(cove, "back")).toBe(true);
    expect(hasModifier(cove, "lying")).toBe(false);
    expect(isLyingOgee(createElement({ type: "reverseOgee", mod: "lying" }, 1))).toBe(true);
    expect(isLyingOgee(createElement({ type: "ogee" }, 1))).toBe(false);
    expect(isLyingOgee(createElement({ type: "astragal", mod: "soft" }, 1))).toBe(false);
  });
});

describe("patchElement", () => {
  it("applies a patch and clears a modifier the new type doesn't allow", () => {
    const scotia = createElement({ type: "scotia", mod: "back" }, 1);
    expect(patchElement(scotia, { type: "flute" }).mod).toBe("");
    expect(patchElement(scotia, { w: 1 }).mod).toBe("back");
    expect(patchElement(createElement({ type: "bead" }, 1), { h: 0.1 }).h).toBe(0.1);
  });

  it("keeps a bead or flute no deeper than a half circle", () => {
    const bead = createElement({ type: "bead", w: 0.25, h: 0.125 }, 1);
    expect(patchElement(bead, { h: 0.5 }).h).toBe(0.125);
    expect(patchElement(bead, { w: 0.125 }).h).toBe(0.0625);
    const flute = createElement({ type: "flute", w: 0.5, h: 0.125 }, 2);
    expect(patchElement(flute, { h: 1 }).h).toBe(0.25);
    expect(patchElement(createElement({ type: "gothicBead" }, 3), { h: 1 }).h).toBe(1);
  });

  it("keeps a gothic bead tall enough to come to a point", () => {
    const g = createElement({ type: "gothicBead", w: 0.375, h: 0.375 }, 4);
    expect(patchElement(g, { h: 0.0625 }).h).toBe(0.25);
    expect(patchElement(g, { w: 1 }).h).toBe(0.5625);
    expect(patchElement(g, { w: 0.25 }).h).toBe(0.375);
    expect(gothicMinHeight(0.5)).toBe(0.3125);
  });
});

describe("isElementType", () => {
  it("accepts the names of element types only", () => {
    expect(ELEMENT_TYPES.every(isElementType)).toBe(true);
    for (const value of ["Bead", "bead ", "", 3, undefined, null]) {
      expect(isElementType(value)).toBe(false);
    }
  });
});
