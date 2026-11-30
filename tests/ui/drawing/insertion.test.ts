import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createElements } from "../../../src/core/element";
import { buildProfile } from "../../../src/core/geometry/build";
import type { Span } from "../../../src/ui/drawing/insertion";
import { elementSpans } from "../../../src/ui/drawing/insertion";
import { insertionAt } from "../../../src/ui/drawing/insertion";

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

  it("puts an element with no primitives at the origin", () => {
    expect(elementSpans({ segments: [[]] })).toEqual([{ lo: 0, hi: 0, mid: 0, top: 0, bottom: 0 }]);
  });
});

describe("insertionAt", () => {
  const spans = [span(1, 1.5), span(0.5, 1), span(0, 0.5)];

  it("counts the elements whose middle is right of the pointer", () => {
    expect(insertionAt(spans, 2, -1)).toEqual({ slot: 0, x: 1.5 });
    expect(insertionAt(spans, 0.9, -1)).toEqual({ slot: 1, x: 1 });
    expect(insertionAt(spans, 0.1, -1)).toEqual({ slot: 3, x: 0 });
  });

  it("leaves out the dragged element", () => {
    expect(insertionAt(spans, 0.9, 1)).toEqual({ slot: 1, x: 0.75 });
  });

  it("draws the line at 0 with nothing else on the profile", () => {
    expect(insertionAt([span(0, 1)], 0.3, 0)).toEqual({ slot: 0, x: 0 });
  });
});
