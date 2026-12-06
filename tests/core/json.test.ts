import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { isJSONArray } from "../../src/core/json";
import { isJSONObject } from "../../src/core/json";

describe("isJSONObject", () => {
  it("accepts objects only", () => {
    expect(isJSONObject({ a: 1 })).toBe(true);
    expect(isJSONObject([1])).toBe(false);
    expect(isJSONObject(null)).toBe(false);
    expect(isJSONObject("x")).toBe(false);
    expect(isJSONObject(undefined)).toBe(false);
  });
});

describe("isJSONArray", () => {
  it("accepts arrays only", () => {
    expect(isJSONArray([1])).toBe(true);
    expect(isJSONArray({ a: 1 })).toBe(false);
    expect(isJSONArray(undefined)).toBe(false);
  });
});
