import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { lineCount } from "../../../src/ui/export/lineCount";

describe("lineCount", () => {
  it("wraps between words once the text is longer than a line", () => {
    expect(lineCount("12345 7890", 0.5, 5)).toBe(1);
    expect(lineCount("12345 78901", 0.5, 5)).toBe(2);
    expect(lineCount("12345 78901 3456", 0.5, 5)).toBe(2);
    expect(lineCount("12345 78901 34567", 0.5, 5)).toBe(3);
  });

  it("breaks a word longer than a line", () => {
    expect(lineCount("12345678901", 0.5, 5)).toBe(2);
    expect(lineCount("12 12345678901", 0.5, 5)).toBe(3);
  });
});
