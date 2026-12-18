import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ANGLES } from "../../src/core/config";
import { CONFIG } from "../../src/core/config";
import { toRadians } from "../../src/core/geometry/angles";

describe("CONFIG", () => {
  it("holds positive thresholds", () => {
    for (const value of Object.values(CONFIG)) expect(value).toBeGreaterThan(0);
  });

  it("holds angles between level and vertical", () => {
    for (const angle of [
      CONFIG.smoothJoinDeg,
      CONFIG.nearHorizontalDeg,
      CONFIG.quirkSlopeDeg,
      CONFIG.continuationDeg,
      CONFIG.verticalDeg,
    ]) {
      expect(angle).toBeLessThan(90);
    }
  });

  it("holds fractions below one", () => {
    for (const fraction of [CONFIG.beakSplit, CONFIG.softRhoMax, CONFIG.softRhoRoom]) {
      expect(fraction).toBeLessThan(1);
    }
  });

  it("keeps the floating-point slack below every size it guards", () => {
    for (const size of [
      CONFIG.tol,
      CONFIG.minDimension,
      CONFIG.minChordHeight,
      CONFIG.minLyingSagitta,
      CONFIG.minSoftFillet,
      CONFIG.minCutWidth,
    ]) {
      expect(CONFIG.eps).toBeLessThan(size);
    }
  });
});

describe("ANGLES", () => {
  it("holds the angle thresholds in radians, and their sines", () => {
    expect(ANGLES).toEqual({
      smoothJoin: toRadians(CONFIG.smoothJoinDeg),
      smoothJoinSine: Math.sin(toRadians(CONFIG.smoothJoinDeg)),
      nearHorizontalSine: Math.sin(toRadians(CONFIG.nearHorizontalDeg)),
      continuation: toRadians(CONFIG.continuationDeg),
      verticalSine: Math.sin(toRadians(CONFIG.verticalDeg)),
    });
    expect(ANGLES.smoothJoin).toBeCloseTo((12 * Math.PI) / 180, 15);
  });

  it("can't be changed", () => {
    expect(Object.isFrozen(ANGLES)).toBe(true);
  });
});
