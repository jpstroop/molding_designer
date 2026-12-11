import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createElements } from "../../../src/core/element";
import { ONE_SIDED } from "../../../src/core/sides";
import { boardEnd } from "../../../src/ui/export/printLayout";
import { figureWidth } from "../../../src/ui/export/printLayout";
import { PRINT_LAYOUT } from "../../../src/ui/export/printLayout";
import { printRound } from "../../../src/ui/export/printLayout";
import { describeProfile } from "../../../src/ui/state/profileDescription";
import { START } from "../../../src/ui/state/sample";

const oneSided = describeProfile({ left: START, right: ONE_SIDED }).board;
const twoSided = describeProfile({
  left: START,
  right: { ...ONE_SIDED, elements: createElements([{ type: "fillet" }], 4) },
}).board;

describe("printRound", () => {
  it("rounds to a ten-thousandth of an inch", () => {
    expect(printRound(1.23456)).toBe(1.2346);
    expect(printRound(0.1 + 0.2)).toBe(0.3);
  });
});

describe("boardEnd", () => {
  it("runs a one-sided face past the profile, and stops at a two-sided board's right edge", () => {
    expect(boardEnd(oneSided)).toBeCloseTo(oneSided.left.endX + PRINT_LAYOUT.pastFace);
    expect(boardEnd(twoSided)).toBe(twoSided.right?.start[0]);
  });
});

describe("figureWidth", () => {
  it("is the drawn board with room either side for the dimensions", () => {
    const { left, right } = PRINT_LAYOUT.pad;
    expect(figureWidth(oneSided)).toBeCloseTo(
      left + boardEnd(oneSided) - oneSided.left.start[0] + right,
    );
    expect(printRound(figureWidth(oneSided))).toBe(3.175);
  });
});
