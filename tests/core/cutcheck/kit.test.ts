import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { BEAD_SIZES } from "../../../src/core/cutcheck/kit";
import { CATALOGUE } from "../../../src/core/cutcheck/kit";
import { HR_NUMBERS } from "../../../src/core/cutcheck/kit";
import { hrRadius } from "../../../src/core/cutcheck/kit";

describe("hrRadius", () => {
  it("is n/16″ to No. 12, then 1/8″ per number", () => {
    expect(hrRadius(2)).toBe(0.125);
    expect(hrRadius(12)).toBe(0.75);
    expect(hrRadius(14)).toBe(1);
    expect(hrRadius(16)).toBe(1.25);
    expect(hrRadius(18)).toBe(1.5);
  });
});

describe("CATALOGUE", () => {
  it("has every hollow, round and side-bead size, a pair of snipes bills and rabbets", () => {
    expect(CATALOGUE).toEqual({ hr: HR_NUMBERS, beads: BEAD_SIZES, snipes: "pair", rabbets: true });
    expect(HR_NUMBERS).toHaveLength(18);
    expect(BEAD_SIZES[0]).toBe(0.125);
    expect(BEAD_SIZES.at(-1)).toBe(1);
  });
});
