import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createElements } from "../../../src/core/element";
import { buildProfile } from "../../../src/core/geometry/build";
import { dimensionsText } from "../../../src/ui/summary/dimensions";

describe("dimensionsText", () => {
  it("gives width, depth, chord and the element count", () => {
    const one = createElements([{ type: "bevel", w: 0.25, h: 0.25 }]);
    expect(dimensionsText(buildProfile(one), 1)).toBe(
      "Cuts 1⁄4″ on × 1⁄4″ down · chord ≈3⁄8″ at 45° · 1 element",
    );
    const two = createElements([{ type: "fillet" }, { type: "fillet" }]);
    expect(dimensionsText(buildProfile(two), 2)).toMatch(/· 2 elements$/);
  });

  it("says when there is nothing to measure", () => {
    expect(dimensionsText(buildProfile([]), 0)).toBe("No elements");
  });
});
