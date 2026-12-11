import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ELEMENT_TYPES } from "../../../src/core/elementType";
import { iconPath } from "../../../src/ui/palette/icon";

function numbers(d: string): ReadonlyArray<number> {
  return [...d.matchAll(/-?\d+\.\d+/g)].map((m) => Number(m[0]));
}

describe("iconPath", () => {
  it("fits every element's default shape inside the 56 × 28 box", () => {
    for (const type of ELEMENT_TYPES) {
      const d = iconPath(type);
      expect(d.startsWith("M")).toBe(true);
      const pts = d
        .split(/(?=[MLA])/)
        .map((c) => numbers(c).slice(-2))
        .filter((p) => p.length === 2);
      for (const [x, y] of pts) {
        expect(x).toBeGreaterThanOrEqual(3.9);
        expect(x).toBeLessThanOrEqual(52.1);
        expect(y).toBeGreaterThanOrEqual(3.9);
        expect(y).toBeLessThanOrEqual(24.1);
      }
    }
  });

  it("draws arcs exactly", () => {
    expect(iconPath("ovolo")).toContain("A");
    expect(iconPath("fillet")).not.toContain("A");
  });
});
