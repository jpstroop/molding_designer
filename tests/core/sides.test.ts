import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createElement } from "../../src/core/element";
import { createElements } from "../../src/core/element";
import { CENTER_ID } from "../../src/core/sides";
import { NO_CENTER } from "../../src/core/sides";
import { ONE_SIDED } from "../../src/core/sides";
import { builtRight } from "../../src/core/sides";
import { hasCenter } from "../../src/core/sides";
import { isTwoSided } from "../../src/core/sides";
import { patchCenter } from "../../src/core/sides";
import { toCenter } from "../../src/core/sides";

describe("ONE_SIDED", () => {
  it("has nothing on the right, no mirror and a center fillet of no width", () => {
    expect(ONE_SIDED).toEqual({ elements: [], mirror: false, center: NO_CENTER });
    expect(NO_CENTER).toEqual(createElement({ type: "fillet", w: 0 }, CENTER_ID));
  });
});

describe("patchCenter", () => {
  it("starts a new type from its defaults", () => {
    const bead = patchCenter(NO_CENTER, { type: "bead", w: 2 });
    expect(bead).toEqual(createElement({ type: "bead" }, CENTER_ID));
  });

  it("changes the shape and keeps it symmetric", () => {
    const a = patchCenter(NO_CENTER, { type: "astragal" });
    expect(patchCenter(a, { mod: "soft", innerFillet: false, step: 0.5, cite: false })).toEqual({
      ...a,
      mod: "soft",
    });
    const bead = patchCenter(NO_CENTER, { type: "bead" });
    expect(patchCenter(bead, { h: 2 }).h).toBe(bead.w / 2);
  });

  it("returns the same center when nothing changes", () => {
    const g = patchCenter(NO_CENTER, { type: "gothicBead" });
    expect(patchCenter(g, { step: 1 })).toBe(g);
    expect(patchCenter(g, { type: "gothicBead", w: g.w })).toBe(g);
  });
});

describe("hasCenter", () => {
  it("is true for a center element of a center type, unless a fillet of no width", () => {
    expect(hasCenter(NO_CENTER)).toBe(false);
    expect(hasCenter(patchCenter(NO_CENTER, { w: 0.125 }))).toBe(true);
    expect(hasCenter(patchCenter(NO_CENTER, { type: "flute" }))).toBe(true);
    expect(hasCenter(createElement({ type: "ogee" }, CENTER_ID))).toBe(false);
  });
});

describe("isTwoSided", () => {
  it("is true for a mirrored right side or one with elements of its own", () => {
    expect(isTwoSided(ONE_SIDED)).toBe(false);
    expect(isTwoSided({ ...ONE_SIDED, mirror: true })).toBe(true);
    expect(isTwoSided({ ...ONE_SIDED, elements: createElements([{ type: "cove" }]) })).toBe(true);
  });
});

describe("builtRight", () => {
  const left = createElements([{ type: "bead" }]);
  const rightElements = createElements([{ type: "cove" }], 2);

  it("is the left side when mirrored, the right side's own elements, or nothing", () => {
    expect(builtRight(left, { ...ONE_SIDED, mirror: true, elements: rightElements })).toBe(left);
    expect(builtRight(left, { ...ONE_SIDED, elements: rightElements })).toBe(rightElements);
    expect(builtRight(left, ONE_SIDED)).toBeUndefined();
  });
});

describe("toCenter", () => {
  const left = createElements([
    { type: "gothicBead", w: 0.5, h: 0.4, step: -0.125 },
    { type: "astragal", mod: "soft", innerFillet: false },
    { type: "cove" },
  ]);
  const right = {
    elements: createElements([{ type: "flute" }, { type: "ovolo" }], 4),
    mirror: false,
    center: NO_CENTER,
  };

  it("moves a left-side element onto the center line with its sizes, made symmetric", () => {
    const s = toCenter(left, right, { kind: "side", side: "left", index: 0 });
    expect(s?.left).toEqual(left.slice(1));
    expect(s?.right.elements).toBe(right.elements);
    expect(s?.right.center).toEqual({ ...left[0], id: CENTER_ID, step: 0 });
  });

  it("keeps an astragal soft and gives it both fillets", () => {
    const c = toCenter(left, right, { kind: "side", side: "left", index: 1 })?.right.center;
    expect(c).toEqual({ ...left[1], id: CENTER_ID, innerFillet: true });
  });

  it("moves a right-side element, leaving the left side alone", () => {
    const s = toCenter(left, right, { kind: "side", side: "right", index: 0 });
    expect(s?.left).toBe(left);
    expect(s?.right.elements).toEqual(right.elements.slice(1));
    expect(s?.right.center.type).toBe("flute");
  });

  it("puts a new element of a type on the center line at its default sizes", () => {
    const c = toCenter(left, right, { kind: "new", type: "bead" })?.right.center;
    expect(c).toEqual(createElement({ type: "bead" }, CENTER_ID));
  });

  it("refuses what can't sit on the center line", () => {
    expect(toCenter(left, right, { kind: "new", type: "ogee" })).toBeUndefined();
    expect(toCenter(left, right, { kind: "side", side: "left", index: 2 })).toBeUndefined();
    expect(toCenter(left, right, { kind: "side", side: "left", index: 9 })).toBeUndefined();
    const mirrored = { ...right, mirror: true };
    expect(toCenter(left, mirrored, { kind: "side", side: "right", index: 0 })).toBeUndefined();
    const lone = { ...right, elements: right.elements.slice(0, 1) };
    expect(toCenter(left, lone, { kind: "side", side: "right", index: 0 })).toBeUndefined();
  });
});
