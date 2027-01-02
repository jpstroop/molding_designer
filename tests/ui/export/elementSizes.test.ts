import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ProfileElementInput } from "../../../src/core/element";
import { createElement } from "../../../src/core/element";
import { elementSizes } from "../../../src/ui/export/elementSizes";

function sizes(input: ProfileElementInput): string {
  return elementSizes(createElement(input, 1), { innermost: false });
}

describe("elementSizes", () => {
  it("puts the radius after the element's own sizes and before its step", () => {
    expect(sizes({ type: "ovolo" })).toBe("Width 3⁄8″ · Rise 3⁄8″ · Radius 3⁄8″ · level");
  });

  it("puts the radius after the sweep", () => {
    expect(sizes({ type: "cove", w: 0.4375, h: 0.25, sweep: 60, step: -0.0625 })).toBe(
      "Width 7⁄16″ · Rise 1⁄4″ · Sweep 60° · Elliptical · ↓ 1⁄16″",
    );
    const w = 0.5 * Math.sin(Math.PI / 3);
    expect(sizes({ type: "cove", w, h: 0.25, sweep: 60 })).toBe(
      "Width ≈7⁄16″ · Rise 1⁄4″ · Sweep 60° · Radius 1⁄2″ · level",
    );
  });

  it("says nothing of curves for an element with none of its own", () => {
    expect(sizes({ type: "fillet" })).toBe("Width 1⁄8″ · level");
    expect(sizes({ type: "quirk" })).toBe("Depth 1⁄8″ · Bottom width 1⁄32″ · level");
  });

  it("says which of a scotia's two radii is at its inner end, whichever way it faces", () => {
    expect(sizes({ type: "scotia", w: 0.625 })).toBe(
      "Width 5⁄8″ · Depth 3⁄16″ · Inner end higher 1⁄4″ · " +
        "Inner end radius 7⁄16″, other radius 3⁄16″ · level",
    );
    expect(sizes({ type: "scotia", mod: "back", w: 0.625 })).toMatch(
      / · Inner end radius 3⁄16″, other radius 7⁄16″ · /,
    );
  });

  it("says once that a scotia's curves share a radius, or are elliptical", () => {
    expect(sizes({ type: "scotia", w: 0.375, r: 0 })).toBe(
      "Width 3⁄8″ · Depth 3⁄16″ · Inner end higher 0″ · Radius 3⁄16″ · level",
    );
    expect(sizes({ type: "scotia" })).toBe(
      "Width 1⁄2″ · Depth 3⁄16″ · Inner end higher 1⁄4″ · Elliptical · level",
    );
  });

  it("says which of a beak's curves is which, circular or not", () => {
    expect(sizes({ type: "beak" })).toBe(
      "Width 1⁄2″ · Height 3⁄8″ · Convex radius ≈7⁄16″, concave elliptical · level",
    );
    expect(sizes({ type: "beak", w: 1.25, h: 0.6875 })).toBe(
      "Width 1 1⁄4″ · Height 11⁄16″ · Convex radius ≈11⁄16″, concave radius 11⁄16″ · level",
    );
  });

  it("never gives a small radius as 0″", () => {
    expect(sizes({ type: "ogee", mod: "lying", w: 0.0625, h: 0.0625 })).toBe(
      "Width 1⁄16″ · Crest to trough 1⁄16″ · Radius ≈1⁄64″ · level",
    );
  });

  it("gives the innermost element's depth below the board face", () => {
    const ovolo = createElement({ type: "ovolo", step: -0.0625 }, 1);
    expect(elementSizes(ovolo, { innermost: true })).toMatch(
      / · Radius 3⁄8″ · Below board face 1⁄16″$/,
    );
  });

  it("ends with the radius for the center element, which has no step", () => {
    expect(elementSizes(createElement({ type: "astragal" }, 0), undefined)).toBe(
      "Diameter 1⁄4″ · Fillet width 1⁄16″ · Radius 1⁄8″",
    );
  });
});
