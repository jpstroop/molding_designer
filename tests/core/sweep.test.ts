import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { CONFIG } from "../../src/core/config";
import { createElement } from "../../src/core/element";
import type { ElementType } from "../../src/core/elementType";
import { ELEMENT_TYPES } from "../../src/core/elementType";
import { toRadians } from "../../src/core/geometry/angles";
import { arcSpan } from "../../src/core/sweep";
import { isFullSweep } from "../../src/core/sweep";
import { hasSweep } from "../../src/core/sweep";
import { sizesAtSweep } from "../../src/core/sweep";

describe("hasSweep", () => {
  it("is true for the types drawn with arcs that reach the vertical, back or not", () => {
    const swept: ReadonlyArray<ElementType> = ["ovolo", "cove", "scotia", "reverseOgee"];
    for (const type of ELEMENT_TYPES) {
      expect(hasSweep({ type, mod: undefined }), type).toBe(swept.includes(type));
    }
    for (const type of swept) expect(hasSweep({ type, mod: "back" }), type).toBe(true);
  });

  it("is false for a lying reverse ogee, whose ends are both level", () => {
    expect(hasSweep({ type: "reverseOgee", mod: "lying" })).toBe(false);
  });
});

describe("isFullSweep", () => {
  it("is true only of the sweep field of an element at 90°", () => {
    const cove = createElement({ type: "cove" }, 1);
    expect(isFullSweep(cove, "sweep")).toBe(true);
    expect(isFullSweep(cove, "w")).toBe(false);
    expect(isFullSweep({ ...cove, sweep: 85 }, "sweep")).toBe(false);
  });
});

describe("arcSpan", () => {
  it("covers exactly the half axes at a full sweep", () => {
    expect(arcSpan(90)).toEqual({ angle: Math.PI / 2, across: 1, up: 1 });
  });

  it("covers less of each at a smaller one", () => {
    const { angle, across, up } = arcSpan(60);
    expect(angle).toBeCloseTo(Math.PI / 3, 12);
    expect(across).toBeCloseTo(Math.sqrt(3) / 2, 12);
    expect(up).toBeCloseTo(0.5, 12);
  });

  it("covers no less than the smallest arc drawn, so its size can be divided by it", () => {
    expect(arcSpan(1e-300)).toEqual(arcSpan(CONFIG.minSweepDeg));
    expect(arcSpan(1e-300).angle).toBe(toRadians(CONFIG.minSweepDeg));
    expect(arcSpan(1e-300).up).toBeGreaterThan(0);
  });
});

describe("sizesAtSweep", () => {
  it("scales the width by the sine and the heights by the versed sine", () => {
    const e = createElement({ type: "scotia", w: 0.5, h: 0.1875, r: 0.25 }, 1);
    const { w, h, r } = sizesAtSweep(e, 60);
    expect(w).toBeCloseTo((0.5 * Math.sqrt(3)) / 2, 12);
    expect(h).toBeCloseTo(0.09375, 12);
    expect(r).toBeCloseTo(0.125, 12);
  });

  it("gives back exactly the sizes it had, however many sweeps it goes through", () => {
    for (const [w, h, r] of [
      [0.375, 0.375, 0],
      [0.3, 0.7, 0.1],
      [2.9375, 1.0625, 1.4375],
    ] as const) {
      let e = createElement({ type: "scotia", w, h, r }, 1);
      for (let turn = 0; turn < 20; turn++) {
        for (const sweep of [85, 65, 30, 45, 70, 90]) {
          e = { ...e, ...sizesAtSweep(e, sweep), sweep };
        }
      }
      expect(e).toMatchObject({ w, h, r, sweep: 90 });
    }
  });
});
