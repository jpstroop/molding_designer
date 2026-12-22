import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createElement } from "../../src/core/element";
import { createElements } from "../../src/core/element";
import { hasModifier } from "../../src/core/element";
import { isLyingOgee } from "../../src/core/element";
import { patchElement } from "../../src/core/element";
import { sameShape } from "../../src/core/element";

describe("createElement", () => {
  it("fills defaults", () => {
    expect(createElement({ type: "scotia" }, 7)).toEqual({
      id: 7,
      type: "scotia",
      mod: undefined,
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
    expect(createElement({ type: "bead", mod: "back" }, 1).mod).toBeUndefined();
    expect(createElement({ type: "cove", mod: "back" }, 1).mod).toBe("back");
    expect(createElement({ type: "astragal", mod: "soft" }, 1).mod).toBe("soft");
    expect(createElement({ type: "astragal", mod: "back" }, 1).mod).toBeUndefined();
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
    expect(patchElement(scotia, { type: "flute" }).mod).toBeUndefined();
    expect(patchElement(scotia, { w: 1 }).mod).toBe("back");
    expect(patchElement(scotia, { mod: undefined }).mod).toBeUndefined();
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
  });

  it("leaves a height outside the limits alone until the type or a size changes", () => {
    const low = createElement({ type: "gothicBead", w: 1, h: 0.25 }, 5);
    expect(patchElement(low, { step: -0.25 })).toEqual({ ...low, step: -0.25 });
    expect(patchElement(low, { w: 1, h: 0.25 })).toEqual(low);
    expect(patchElement(low, { h: 0.3125 }).h).toBe(0.5625);
    expect(patchElement(low, { w: 0.9375 }).h).toBe(0.5);
    const tall = createElement({ type: "bead", w: 0.25, h: 0.5 }, 6);
    expect(patchElement(tall, { step: 0.0625 }).h).toBe(0.5);
    expect(patchElement(tall, { type: "gothicBead" }).h).toBe(0.5);
    expect(patchElement(low, { type: "bead" }).h).toBe(0.25);
    expect(patchElement(tall, { type: "flute" }).h).toBe(0.125);
  });
});

describe("sameShape", () => {
  const e = createElement({ type: "astragal", mod: "soft", w: 0.5, h: 0.125, step: 0.0625 }, 1);

  it("matches elements alike in everything but their ids", () => {
    expect(sameShape(e, { ...e, id: 9 })).toBe(true);
  });

  it("tells elements apart by any one field", () => {
    for (const change of [
      { type: "bead" },
      { mod: undefined },
      { step: 0 },
      { cite: false },
      { w: 0.25 },
      { h: 0.25 },
      { r: 1 },
      { innerFillet: false },
    ] as const) {
      expect(sameShape(e, { ...e, ...change })).toBe(false);
    }
  });
});
