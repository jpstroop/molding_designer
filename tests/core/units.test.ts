import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { frac } from "../../src/core/units";
import { frac32 } from "../../src/core/units";
import { radiusLabel } from "../../src/core/units";
import { round4 } from "../../src/core/units";
import { snapTo } from "../../src/core/units";

describe("frac", () => {
  it("formats sixteenths in lowest terms", () => {
    expect(frac(0)).toBe("0″");
    expect(frac(0.0625)).toBe("1⁄16″");
    expect(frac(0.5)).toBe("1⁄2″");
    expect(frac(1)).toBe("1″");
    expect(frac(1.25)).toBe("1 1⁄4″");
  });

  it("marks values that aren't exact sixteenths and keeps the sign", () => {
    expect(frac(0.3)).toBe("≈5⁄16″");
    expect(frac(-0.125)).toBe("−1⁄8″");
    expect(frac(-0.01)).toBe("≈0″");
  });
});

describe("frac32", () => {
  it("uses thirty-seconds only when needed", () => {
    expect(frac32(0.03125)).toBe("1⁄32″");
    expect(frac32(1.09375)).toBe("1 3⁄32″");
    expect(frac32(0.0625)).toBe("1⁄16″");
  });
});

describe("radiusLabel", () => {
  it("shows a fraction or three decimals", () => {
    expect(radiusLabel(0.25)).toBe("R1⁄4″");
    expect(radiusLabel(0.3)).toBe("R≈0.300″");
  });
});

describe("rounding", () => {
  it("rounds to four places and snaps to a step", () => {
    expect(round4(0.123456)).toBe(0.1235);
    expect(snapTo(0.2, 0.0625)).toBe(0.1875);
  });
});
