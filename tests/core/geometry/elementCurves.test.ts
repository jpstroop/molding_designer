import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createElement } from "../../../src/core/element";
import type { ProfileElementInput } from "../../../src/core/element";
import { ELEMENT_TYPES } from "../../../src/core/elementType";
import type { ElementCurve } from "../../../src/core/geometry/elementCurves";
import { elementCurves } from "../../../src/core/geometry/elementCurves";
import { sizesAtSweep } from "../../../src/core/sweep";

/** An element's curves, with floating-point error rounded off their radii. */
function curves(input: ProfileElementInput): ReadonlyArray<ElementCurve> {
  return elementCurves(createElement(input, 1)).map(({ convex, radius }) => ({
    convex,
    radius: radius === undefined ? undefined : Number(radius.toFixed(6)),
  }));
}

function radii(input: ProfileElementInput): ReadonlyArray<number | undefined> {
  return curves(input).map((c) => c.radius);
}

describe("elementCurves", () => {
  it.each([
    { curve: "an ovolo", input: { type: "ovolo", w: 0.375, h: 0.375 }, radius: 0.375 },
    { curve: "a cove", input: { type: "cove", w: 0.5, h: 0.5 }, radius: 0.5 },
    { curve: "a back cove", input: { type: "cove", mod: "back", w: 0.5, h: 0.5 }, radius: 0.5 },
    { curve: "a half-circle bead", input: { type: "bead", w: 0.25, h: 0.125 }, radius: 0.125 },
    { curve: "a shallow bead", input: { type: "bead", w: 0.5, h: 0.125 }, radius: 0.3125 },
    { curve: "a shallow flute", input: { type: "flute", w: 0.5, h: 0.125 }, radius: 0.3125 },
    { curve: "a gothic bead", input: { type: "gothicBead", w: 0.5, h: 0.5 }, radius: 0.625 },
    { curve: "an ogee", input: { type: "ogee", w: 0.5, h: 0.5 }, radius: 0.25 },
    { curve: "a reverse ogee", input: { type: "reverseOgee", w: 0.5, h: 0.5 }, radius: 0.25 },
    {
      curve: "a lying ogee",
      input: { type: "ogee", mod: "lying", w: 1, h: 0.25 },
      radius: 0.3125,
    },
    {
      curve: "a lying reverse ogee",
      input: { type: "reverseOgee", mod: "lying", w: 1, h: 0.25 },
      radius: 0.3125,
    },
    { curve: "an astragal's bead", input: { type: "astragal", w: 0.5, h: 0.125 }, radius: 0.25 },
    {
      curve: "a soft astragal's bead, not its blends",
      input: { type: "astragal", mod: "soft", w: 0.5, h: 0.125 },
      radius: 0.25,
    },
  ] as const)("gives the one radius of $curve", ({ input, radius }) => {
    expect(radii(input)).toEqual([radius]);
  });

  it.each(["fillet", "bevel", "quirk"] as const)("lists nothing for a %s", (type) => {
    expect(curves({ type })).toEqual([]);
  });

  it("gives no radius for an elliptical curve", () => {
    for (const type of ["ovolo", "cove", "ogee", "reverseOgee"] as const) {
      expect(radii({ type, w: 0.5, h: 0.4375 })).toEqual([undefined]);
    }
    expect(radii({ type: "scotia" })).toEqual([undefined, undefined]);
  });

  it("calls an arc elliptical however small it is, unless its half axes match", () => {
    expect(radii({ type: "ovolo", w: 0.02, h: 0.01 })).toEqual([undefined]);
    expect(radii({ type: "ovolo", w: 0.375, h: 0.3765 })).toEqual([undefined]);
    expect(radii({ type: "ovolo", w: 0.375, h: 0.3752 })).toEqual([0.375]);
  });

  it("keeps the radius of a circular arc at every sweep", () => {
    const full = createElement({ type: "cove", w: 0.375, h: 0.375 }, 1);
    for (const sweep of [30, 45, 70, 85]) {
      expect(radii({ type: "cove", ...sizesAtSweep(full, sweep), sweep })).toEqual([0.375]);
    }
  });

  it("lists a scotia's radii from its inner end, whichever way it faces", () => {
    const scotia = { type: "scotia", w: 0.625, h: 0.1875, r: 0.25 } as const;
    expect(radii(scotia)).toEqual([0.4375, 0.1875]);
    expect(radii({ ...scotia, mod: "back" })).toEqual([0.1875, 0.4375]);
  });

  it("lists a beak's convex curve first, whichever way it faces", () => {
    const beak = { type: "beak", w: 1.25, h: 0.6875 } as const;
    const both = [
      { convex: true, radius: 0.701389 },
      { convex: false, radius: 0.6875 },
    ];
    expect(curves(beak)).toEqual(both);
    expect(curves({ ...beak, mod: "back" })).toEqual(both);
  });

  it("can find one of a beak's curves circular and the other elliptical", () => {
    expect(curves({ type: "beak", w: 0.5, h: 0.375 })).toEqual([
      { convex: true, radius: 0.425 },
      { convex: false, radius: undefined },
    ]);
  });

  it("never gives a radius of zero, whatever sizes a file holds", () => {
    for (const type of ELEMENT_TYPES) {
      for (const size of [0, 0.0001, 0.01]) {
        for (const { radius } of elementCurves(
          createElement({ type, w: size, h: size, r: size }, 1),
        )) {
          expect(radius === undefined || radius > 0).toBe(true);
        }
      }
    }
  });
});
