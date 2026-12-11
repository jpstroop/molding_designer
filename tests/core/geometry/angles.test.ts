import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { angleBetween } from "../../../src/core/geometry/angles";
import { toDegrees } from "../../../src/core/geometry/angles";
import { toRadians } from "../../../src/core/geometry/angles";

describe("toRadians", () => {
  it("converts degrees to radians", () => {
    expect(toRadians(180)).toBe(Math.PI);
    expect(toRadians(90)).toBe(Math.PI / 2);
    expect(toRadians(-45)).toBeCloseTo(-Math.PI / 4, 15);
  });
});

describe("toDegrees", () => {
  it("converts radians to degrees, undoing toRadians", () => {
    expect(toDegrees(Math.PI)).toBe(180);
    expect(toDegrees(Math.atan2(1, 1))).toBe(45);
    expect(toDegrees(toRadians(12))).toBeCloseTo(12, 12);
  });
});

describe("angleBetween", () => {
  it("wraps around a full turn", () => {
    expect(angleBetween(0.1, 2 * Math.PI - 0.1)).toBeCloseTo(0.2);
    expect(angleBetween(0, Math.PI)).toBeCloseTo(Math.PI);
  });
});
