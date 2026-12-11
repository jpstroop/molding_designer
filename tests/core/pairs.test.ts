import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { LengthMismatchError } from "../../src/core/pairs";
import { pairUp } from "../../src/core/pairs";

describe("pairUp", () => {
  it("pairs the items of two lists in order", () => {
    expect(pairUp(["a", "b"], [1, 2])).toEqual([
      ["a", 1],
      ["b", 2],
    ]);
    expect(pairUp([], [])).toEqual([]);
  });

  it("rejects lists of different lengths", () => {
    expect(() => pairUp(["a", "b"], [1])).toThrow(LengthMismatchError);
    expect(() => pairUp(["a", "b"], [1])).toThrow(/only 1 items/);
    expect(() => pairUp(["a"], [1, 2])).toThrow(/more than 1 items/);
  });
});
