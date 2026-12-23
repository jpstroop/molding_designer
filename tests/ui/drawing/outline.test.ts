import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { TYPE_INFO } from "../../../src/core/elementType";
import { drawnOutline } from "../../../src/ui/drawing/outline";
import { newOutline } from "../../../src/ui/drawing/outline";
import { SCREEN_LAYOUT } from "../../../src/ui/drawing/screenLayout";

const SPAN = { lo: 1, hi: 2, mid: 1.5, top: 0, bottom: -0.5 };
const FRAME = { scale: 100, ox: 10, oy: 20 };

describe("drawnOutline", () => {
  it("carries a drawn element's path in its box on screen, held where it was pressed", () => {
    expect(drawnOutline({ d: "M110 20", span: SPAN }, FRAME, [130, 40])).toEqual({
      d: "M110 20",
      box: { x0: 104, y0: 14, x1: 216, y1: 76 },
      hold: [130, 40],
    });
  });

  it("holds it at its middle when no point is given", () => {
    expect(drawnOutline({ d: "M110 20", span: SPAN }, FRAME, undefined).hold).toEqual([160, 45]);
  });
});

describe("newOutline", () => {
  it("draws a new element of a type at its default size, at the scale, held at its middle", () => {
    const o = newOutline("bead", 100);
    expect(o.d).toMatch(/^M0\.00 -?0\.00 /);
    expect(o.box.x0).toBeCloseTo(-SCREEN_LAYOUT.boxPad);
    expect(o.box.x1).toBeCloseTo(TYPE_INFO.bead.defaults.w * 100 + SCREEN_LAYOUT.boxPad);
    expect(o.hold).toEqual([(o.box.x0 + o.box.x1) / 2, (o.box.y0 + o.box.y1) / 2]);
    expect(newOutline("bead", 200).box.x1).toBeCloseTo(2 * o.box.x1 - SCREEN_LAYOUT.boxPad);
    const flat = newOutline("fillet", 100).box;
    expect(flat.y1 - flat.y0).toBe(2 * SCREEN_LAYOUT.boxPad);
  });
});
