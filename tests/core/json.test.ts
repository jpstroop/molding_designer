import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { isJSONArray } from "../../src/core/json";
import { isJSONObject } from "../../src/core/json";
import { asJSONValue } from "../../src/core/json";
import { isJSONValue } from "../../src/core/json";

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

describe("isJSONValue", () => {
  it("accepts what JSON.parse can return, nested", () => {
    for (const text of ['"x"', "1.5", "true", "null", "[1, [2]]", '{"a": {"b": [null]}}']) {
      expect(isJSONValue(JSON.parse(text))).toBe(true);
    }
  });

  it("accepts any number, as JSON.parse reads one too large for a double as Infinity", () => {
    const parsed: unknown = JSON.parse("[1e999, -1e999]");
    expect(parsed).toEqual([Infinity, -Infinity]);
    expect(isJSONValue(parsed)).toBe(true);
    expect(isJSONValue(Number.NaN)).toBe(true);
  });

  it("checks nesting deeper than the call stack", () => {
    const depth = 200_000;
    const text = `${"[".repeat(depth)}${"]".repeat(depth)}`;
    expect(isJSONValue(JSON.parse(text))).toBe(true);
    expect(isJSONValue(JSON.parse(`${"[".repeat(depth)}"x"${"]".repeat(depth)}`))).toBe(true);
  });

  it("rejects anything JSON can't hold", () => {
    for (const value of [
      undefined,
      (): number => 1,
      Symbol("x"),
      new Date(0),
      [undefined],
      { a: 1n },
      [[[new Date(0)]]],
    ]) {
      expect(isJSONValue(value)).toBe(false);
    }
  });
});

describe("asJSONValue", () => {
  it("passes JSON through and rejects anything else", () => {
    const value: unknown = JSON.parse('{"a": [1]}');
    expect(asJSONValue(value)).toBe(value);
    expect(() => asJSONValue(undefined)).toThrow(/Not a JSON value/);
  });
});
