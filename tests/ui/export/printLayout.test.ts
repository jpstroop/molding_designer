import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createElements } from "../../../src/core/element";
import { ONE_SIDED } from "../../../src/core/sides";
import { boardEnd } from "../../../src/ui/export/printLayout";
import { figureSize } from "../../../src/ui/export/printLayout";
import { PRINT_LAYOUT } from "../../../src/ui/export/printLayout";
import { profileEnd } from "../../../src/ui/export/printLayout";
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

describe("profileEnd", () => {
  it("is where a one-sided profile meets the face, and a two-sided board's right edge", () => {
    expect(profileEnd(oneSided)).toBe(oneSided.left.endX);
    expect(profileEnd(twoSided)).toBe(twoSided.right?.start[0]);
  });
});

describe("boardEnd", () => {
  it("runs a one-sided face past the profile, and stops at a two-sided board's right edge", () => {
    expect(boardEnd(oneSided)).toBeCloseTo(oneSided.left.endX + PRINT_LAYOUT.pastFace);
    expect(boardEnd(twoSided)).toBe(twoSided.right?.start[0]);
  });
});

describe("figureSize", () => {
  it("is the drawn board with room around it for the dimensions", () => {
    const { left, right } = PRINT_LAYOUT.pad;
    expect(figureSize(oneSided).width).toBeCloseTo(
      left + boardEnd(oneSided) - oneSided.left.start[0] + right,
    );
    expect(figureSize(oneSided)).toEqual({ width: 3.175, height: 1.9875 });
  });

  it("comes out exactly at a limit it sums to, with no stray fractions", () => {
    const left = createElements([{ type: "fillet", w: 7.95, step: -0.25 }]);
    const { board } = describeProfile({ left, right: ONE_SIDED });
    expect(figureSize(board).width).toBe(10);
  });
});
