import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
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
