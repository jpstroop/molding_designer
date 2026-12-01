import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createElement } from "../../src/core/element";
import { createElements } from "../../src/core/element";
import { CENTER_ID } from "../../src/core/sides";
import { NO_CENTER } from "../../src/core/sides";
import { ONE_SIDED } from "../../src/core/sides";
import { builtRight } from "../../src/core/sides";
import { patchCenter } from "../../src/core/sides";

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
    expect(patchCenter(a, { mod: "soft", fi: false, step: 0.5, cite: false })).toEqual({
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

  it("refuses an element that isn't symmetric", () => {
    expect(() => patchCenter(NO_CENTER, { type: "ogee" })).toThrow(
      /"ogee" can't sit on the center line/,
    );
  });
});

describe("builtRight", () => {
  const left = createElements([{ type: "bead" }]);
  const own = createElements([{ type: "cove" }], 2);

  it("is the left side when mirrored, the right side's own elements, or nothing", () => {
    expect(builtRight(left, { ...ONE_SIDED, mirror: true, elements: own })).toBe(left);
    expect(builtRight(left, { ...ONE_SIDED, elements: own })).toBe(own);
    expect(builtRight(left, ONE_SIDED)).toBeUndefined();
  });
});
