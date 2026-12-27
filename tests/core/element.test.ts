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
      sweep: 90,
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

  it("takes a sweep only where the type and modifier have one", () => {
    expect(createElement({ type: "cove", sweep: 60 }, 1).sweep).toBe(60);
    expect(createElement({ type: "ogee", sweep: 60 }, 1).sweep).toBe(90);
    expect(createElement({ type: "reverseOgee", mod: "back", sweep: 60 }, 1).sweep).toBe(60);
    expect(createElement({ type: "reverseOgee", mod: "lying", sweep: 60 }, 1).sweep).toBe(90);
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

describe("patchElement with a sweep", () => {
  const cove = createElement({ type: "cove", w: 0.5, h: 0.25, sweep: 60 }, 1);

  it("keeps the curve when the sweep changes, and gives the sizes back at a full one", () => {
    const full = createElement({ type: "cove", w: 0.5, h: 0.25 }, 1);
    const short = patchElement(full, { sweep: 60 });
    expect(short.w).toBeCloseTo(0.5 * Math.sin(Math.PI / 3), 12);
    expect(short.h).toBeCloseTo(0.125, 12);
    expect(patchElement(short, { sweep: 90 })).toEqual(full);
  });

  it("changes nothing for the sweep it has", () => {
    expect(patchElement(cove, { sweep: 60 })).toEqual(cove);
  });

  it("keeps the sweep when a size, step or back changes, and changes only that", () => {
    for (const patch of [{ w: 1 }, { h: 1 }, { step: 0.125 }, { mod: "back" }] as const) {
      expect(patchElement(cove, patch)).toEqual({ ...cove, ...patch });
    }
  });

  it("goes back to a full sweep with a type or modifier that has none, for good", () => {
    const ogee = patchElement(cove, { type: "ogee" });
    expect(ogee).toEqual({ ...cove, type: "ogee", sweep: 90 });
    expect(patchElement(ogee, { type: "cove" }).sweep).toBe(90);
    const reverse = createElement({ type: "reverseOgee", w: 0.5, h: 0.25, sweep: 60 }, 1);
    const lying = patchElement(reverse, { mod: "lying" });
    expect(lying).toEqual({ ...reverse, mod: "lying", sweep: 90 });
    expect(patchElement(lying, { mod: undefined }).sweep).toBe(90);
  });

  it("leaves the sizes alone for a sweep where the element has none, before or after", () => {
    const ogee = createElement({ type: "ogee", w: 0.5, h: 0.25 }, 1);
    expect(patchElement(ogee, { sweep: 60 })).toEqual(ogee);
    expect(patchElement(ogee, { type: "cove", sweep: 60 })).toEqual({
      ...ogee,
      type: "cove",
      sweep: 60,
    });
    expect(patchElement(cove, { type: "ogee", sweep: 30 })).toEqual({
      ...cove,
      type: "ogee",
      sweep: 90,
    });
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
      { sweep: 60 },
      { innerFillet: false },
    ] as const) {
      expect(sameShape(e, { ...e, ...change })).toBe(false);
    }
  });
});
