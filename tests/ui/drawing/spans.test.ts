import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createElements } from "../../../src/core/element";
import { buildProfile } from "../../../src/core/geometry/build";
import type { Span } from "../../../src/ui/drawing/spans";
import { elementSpans } from "../../../src/ui/drawing/spans";
import { spanOf } from "../../../src/ui/drawing/spans";
import { line } from "../../../src/core/geometry/primitives";
import { boxAround } from "../../../src/ui/drawing/spans";
import { screenBox } from "../../../src/ui/drawing/spans";
import { slotAt } from "../../../src/ui/drawing/spans";

function span(lo: number, hi: number): Span {
  return { lo, hi, mid: (lo + hi) / 2, top: 0, bottom: 0 };
}

describe("elementSpans", () => {
  it("measures each element, innermost (rightmost) first", () => {
    const profile = buildProfile(
      createElements([
        { type: "fillet", w: 0.25 },
        { type: "ovolo", w: 0.5, h: 0.5 },
      ]),
    );
    const [inner, edge] = elementSpans(profile);
    expect(edge?.lo).toBeCloseTo(0);
    expect(edge?.hi).toBeCloseTo(0.5);
    expect(edge?.top).toBeCloseTo(0.5);
    expect(edge?.bottom).toBeCloseTo(0);
    expect(inner?.lo).toBeCloseTo(0.5);
    expect(inner?.mid).toBeCloseTo(0.625);
  });
});

describe("slotAt", () => {
  const spans = [span(1, 1.5), span(0.5, 1), span(0, 0.5)];

  it("counts the elements whose middle is on the inner side of the pointer", () => {
    expect(slotAt(spans, 2, -1, { mirrored: false })).toBe(0);
    expect(slotAt(spans, 0.9, -1, { mirrored: false })).toBe(1);
    expect(slotAt(spans, 0.1, -1, { mirrored: false })).toBe(3);
  });

  it("leaves out the dragged element", () => {
    expect(slotAt(spans, 0.9, 1, { mirrored: false })).toBe(1);
  });

  it("counts to the left on the mirrored right side", () => {
    const right = [span(2, 2.5), span(2.5, 3)];
    expect(slotAt(right, 1.9, -1, { mirrored: true })).toBe(0);
    expect(slotAt(right, 2.6, -1, { mirrored: true })).toBe(1);
    expect(slotAt(right, 3.1, -1, { mirrored: true })).toBe(2);
  });
});

describe("spanOf", () => {
  it("is the extent of an element's primitives", () => {
    expect(spanOf([line([0, 0], [1, 0.5])])).toEqual({
      lo: 0,
      hi: 1,
      mid: 0.5,
      top: 0.5,
      bottom: 0,
    });
  });
});

describe("screenBox", () => {
  it("is a span's box on screen, padded on every side", () => {
    const frame = { scale: 100, ox: 10, oy: 200 };
    const s = { lo: 0.5, hi: 1, mid: 0.75, top: 0.25, bottom: -0.5 };
    expect(screenBox(frame, s, 0)).toEqual({ x0: 60, y0: 175, x1: 110, y1: 250 });
    expect(screenBox(frame, s, 6)).toEqual({ x0: 54, y0: 169, x1: 116, y1: 256 });
  });
});

describe("boxAround", () => {
  it("reaches the same distance out from a point on every side", () => {
    expect(boxAround([10, 20], 5)).toEqual({ x0: 5, y0: 15, x1: 15, y1: 25 });
  });
});
