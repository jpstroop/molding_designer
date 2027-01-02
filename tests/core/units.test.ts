import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { degreesText } from "../../src/core/units";
import { frac } from "../../src/core/units";
import { fracAboveZero } from "../../src/core/units";
import { frac32 } from "../../src/core/units";
import { markedFrac32 } from "../../src/core/units";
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

describe("markedFrac32", () => {
  it("formats thirty-seconds in lowest terms, reading as frac does at a sixteenth", () => {
    expect(markedFrac32(3.15625)).toBe("3 5⁄32″");
    expect(markedFrac32(0.03125)).toBe("1⁄32″");
    for (const v of [0, 0.0625, 0.5, 1.25, 2]) expect(markedFrac32(v)).toBe(frac(v));
  });

  it("marks values that aren't exact thirty-seconds and keeps the sign", () => {
    expect(markedFrac32(0.3)).toBe("≈5⁄16″");
    expect(markedFrac32(0.279)).toBe("≈9⁄32″");
    expect(markedFrac32(1.99)).toBe("≈2″");
    expect(markedFrac32(-0.15625)).toBe("−5⁄32″");
    expect(markedFrac32(-0.01)).toBe("≈0″");
  });

  it("marks a value as far from its fraction as frac does", () => {
    for (const off of [0.0012, 0.0013]) {
      expect(markedFrac32(0.5 + off)).toBe(frac(0.5 + off));
      expect(markedFrac32(0.53125 + off).startsWith("≈")).toBe(off > 0.00125);
    }
  });
});

describe("floating-point error", () => {
  const TIE = 0.359375;

  it("rounds a tie between two fractions up, whichever side of it a sum lands on", () => {
    const sum = 0.1 + 0.2 + (TIE - 0.3);
    const under = 1.359375 - 1e-15 - 1;
    expect(under).toBeLessThan(TIE);
    expect(sum).toBeGreaterThan(TIE);
    for (const v of [TIE, TIE - 1e-16, TIE + 1e-16, sum, under]) {
      expect(markedFrac32(v)).toBe("≈3⁄8″");
      expect(markedFrac32(-v)).toBe("≈−3⁄8″");
    }
    for (const v of [0.34375 - 1e-15, 0.34375, 0.34375 + 1e-15]) expect(frac(v)).toBe("≈3⁄8″");
    for (const v of [0.046875 - 1e-15, 0.046875]) expect(frac32(v)).toBe("≈1⁄16″");
    for (const v of [0.03125 - 1e-15, 0.03125]) expect(fracAboveZero(v)).toBe("≈1⁄16″");
  });

  it("still rounds a size truly under a tie down", () => {
    expect(markedFrac32(TIE - 1e-6)).toBe("≈11⁄32″");
    expect(frac(0.34375 - 1e-6)).toBe("≈5⁄16″");
  });

  it("marks a size at the limit of exact, whichever side of it a sum lands on", () => {
    for (const v of [0.72, 0.72 - 1e-15, 0.72 + 1e-15, 0.71875 - 0.00125 + 1e-15]) {
      expect(markedFrac32(v)).toBe("≈23⁄32″");
    }
    expect(markedFrac32(0.72 - 1e-6)).toBe("23⁄32″");
  });
});

describe("frac32", () => {
  it("uses thirty-seconds only when needed", () => {
    expect(frac32(0.03125)).toBe("1⁄32″");
    expect(frac32(1.09375)).toBe("1 3⁄32″");
    expect(frac32(0.0625)).toBe("1⁄16″");
    expect(frac32(0.06)).toBe("≈1⁄16″");
    expect(frac32(0.03)).toBe("1⁄32″");
  });
});

describe("degreesText", () => {
  it("formats degrees to a tenth, marking what isn't exact", () => {
    expect(degreesText(60)).toBe("60°");
    expect(degreesText(62.5)).toBe("62.5°");
    expect(degreesText(62.53)).toBe("≈62.5°");
  });
});

describe("rounding", () => {
  it("snaps to a step", () => {
    expect(snapTo(0.2, 0.0625)).toBe(0.1875);
  });
});

describe("fracAboveZero", () => {
  it("formats as frac does down to half a sixteenth", () => {
    for (const v of [1.5, 0.375, 0.3, 0.0625, 0.03125]) expect(fracAboveZero(v)).toBe(frac(v));
  });

  it("gives a smaller length a finer fraction, never 0″", () => {
    expect(fracAboveZero(0.03)).toBe("≈1⁄32″");
    expect(fracAboveZero(1 / 64)).toBe("≈1⁄64″");
    expect(fracAboveZero(0.0005)).toBe("≈1⁄2048″");
  });
});
