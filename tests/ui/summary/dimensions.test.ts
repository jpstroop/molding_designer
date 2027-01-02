import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { analyze } from "../../../src/core/analysis";
import { createElements } from "../../../src/core/element";
import { buildBoard } from "../../../src/core/geometry/board";
import { buildProfile } from "../../../src/core/geometry/build";
import type { RightSide } from "../../../src/core/sides";
import { NO_CENTER } from "../../../src/core/sides";
import { ONE_SIDED } from "../../../src/core/sides";
import { builtRight } from "../../../src/core/sides";
import { patchCenter } from "../../../src/core/sides";
import { frac } from "../../../src/core/units";
import { markedFrac32 } from "../../../src/core/units";
import { START } from "../../../src/ui/state/sample";
import { dimensionsText } from "../../../src/ui/summary/dimensions";
import { measuresText } from "../../../src/ui/summary/dimensions";

describe("dimensionsText", () => {
  it("gives width, depth, chord and the element count", () => {
    const one = createElements([{ type: "bevel", w: 0.25, h: 0.25 }]);
    expect(dimensionsText(buildProfile(one), 1, frac)).toBe(
      "Cuts 1⁄4″ on × 1⁄4″ down · chord ≈3⁄8″ at 45° · 1 element",
    );
    const two = createElements([{ type: "fillet" }, { type: "fillet" }]);
    expect(dimensionsText(buildProfile(two), 2, frac)).toMatch(/· 2 elements$/);
  });

  it("writes the width and depth in the format given, and the chord to a sixteenth", () => {
    const elements = createElements([{ type: "bevel", w: 0.28125, h: 0.21875 }]);
    const profile = buildProfile(elements);
    expect(dimensionsText(profile, 1, markedFrac32)).toBe(
      "Cuts 9⁄32″ on × 7⁄32″ down · chord ≈3⁄8″ at 38° · 1 element",
    );
    expect(dimensionsText(profile, 1, frac)).toMatch(/^Cuts ≈5⁄16″ on × ≈1⁄4″ down · chord ≈3⁄8″/);
  });

  it("says when there is nothing to measure", () => {
    expect(dimensionsText(buildProfile([]), 0, frac)).toBe("No elements");
  });
});

function measures(right: RightSide, size = frac): string {
  const board = buildBoard(START, builtRight(START, right), right.center);
  return measuresText(START, right, analyze(START), board, size);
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
    const narrow = createElements([{ type: "fillet", w: 0.28125, step: 0 }], 4);
    expect(measures({ ...ONE_SIDED, elements: narrow }, markedFrac32)).toMatch(/^1 13⁄32″ wide × /);
    expect(measures({ ...ONE_SIDED, elements: rightElements })).toMatch(/· 4 elements$/);
  });
});
