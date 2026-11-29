import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { curvePieces } from "../../../src/core/cutcheck/pieces";
import { twoCentre } from "../../../src/core/cutcheck/pieces";
import type { ElementInput } from "../../../src/core/element";
import { createElement } from "../../../src/core/element";

function pieces(input: ElementInput): ReturnType<typeof curvePieces> {
  return curvePieces(createElement(input, 1));
}

describe("twoCentre", () => {
  it("is the radius itself for a circle", () => {
    expect(twoCentre(0.25, 0.25)).toEqual({ tight: 0.25, flat: 0.25 });
  });

  it("gives a tight radius below and a flat radius above the semi-axes", () => {
    const t = twoCentre(0.625, 0.3125);
    expect(t.tight).toBeLessThan(0.3125);
    expect(t.flat).toBeGreaterThan(0.625);
    expect(twoCentre(0.3125, 0.625)).toEqual(t);
  });
});

describe("curvePieces", () => {
  it("has no curves for straight elements", () => {
    expect(pieces({ type: "fillet" })).toEqual([]);
    expect(pieces({ type: "bevel" })).toEqual([]);
    expect(pieces({ type: "quirk" })).toEqual([]);
  });

  it("splits ogees edge side first", () => {
    expect(pieces({ type: "ogee" }).map((p) => p.kind)).toEqual(["concave", "convex"]);
    expect(pieces({ type: "reverseOgee" }).map((p) => p.kind)).toEqual(["convex", "concave"]);
    expect(pieces({ type: "ogee", mod: "lying" }).map((p) => p.part)).toEqual([
      "Flute half",
      "Bead half",
    ]);
    expect(pieces({ type: "reverseOgee", mod: "lying" }).map((p) => p.part)).toEqual([
      "Bead half",
      "Flute half",
    ]);
  });

  it("treats a circular ovolo or cove as one radius", () => {
    expect(pieces({ type: "ovolo", w: 0.25, h: 0.25 })[0]?.radius).toBe(0.25);
    expect(pieces({ type: "cove", w: 0.5, h: 0.25 })[0]?.radius).toBeUndefined();
  });

  it("measures bead and flute arcs", () => {
    const bead = pieces({ type: "bead", w: 0.5, h: 0.25 })[0];
    expect(bead?.radius).toBeCloseTo(0.25);
    expect(bead?.deg).toBeCloseTo(180);
    expect(pieces({ type: "flute" })[0]?.kind).toBe("concave");
  });

  it("adds a soft astragal's blend", () => {
    expect(pieces({ type: "astragal" })).toHaveLength(1);
    expect(pieces({ type: "astragal", mod: "soft" }).map((p) => p.part)).toEqual([
      "Astragal",
      "Soft blend",
    ]);
    expect(pieces({ type: "astragal", mod: "soft", h: 0 })).toHaveLength(1);
  });

  it("covers scotia, gothic bead and beak", () => {
    expect(pieces({ type: "scotia" })[0]?.radius).toBeUndefined();
    expect(pieces({ type: "gothicBead" }).map((p) => p.part)).toEqual(["Left arc", "Right arc"]);
    expect(pieces({ type: "beak" }).map((p) => p.kind)).toEqual(["convex", "concave"]);
  });
});
