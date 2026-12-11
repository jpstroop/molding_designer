import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { analyze } from "../../../src/core/analysis";
import { createElements } from "../../../src/core/element";
import { buildBoard } from "../../../src/core/geometry/board";
import { buildProfile } from "../../../src/core/geometry/build";
import { DEFAULT_NAMING_OPTIONS } from "../../../src/core/naming/whelan";
import type { RightSide } from "../../../src/core/sides";
import { NO_CENTER } from "../../../src/core/sides";
import { ONE_SIDED } from "../../../src/core/sides";
import { builtRight } from "../../../src/core/sides";
import { patchCenter } from "../../../src/core/sides";
import { START } from "../../../src/ui/state/designer";
import { dimensionsText } from "../../../src/ui/summary/dimensions";
import { measuresText } from "../../../src/ui/summary/dimensions";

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

function measures(right: RightSide): string {
  const a = analyze(START, DEFAULT_NAMING_OPTIONS);
  return measuresText(START, right, a, buildBoard(START, builtRight(START, right), right.center));
}

describe("measuresText", () => {
  it("is the profile's own measures when it is one-sided", () => {
    expect(measures(ONE_SIDED)).toBe(
      "Cuts 1 1⁄8″ on × 11⁄16″ down · chord ≈1 5⁄16″ at 31° · 3 elements",
    );
  });

  it("is the board's measures when it is two-sided, counting the center", () => {
    const bead = patchCenter(NO_CENTER, { type: "bead" });
    expect(measures({ ...ONE_SIDED, mirror: true, center: bead })).toBe(
      "2 1⁄2″ wide × 13⁄16″ deep · 7 elements",
    );
    const rightElements = createElements([{ type: "cove" }], 4);
    expect(measures({ ...ONE_SIDED, elements: rightElements })).toMatch(/· 4 elements$/);
  });
});
