import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { lineCount } from "../../../src/ui/export/lineCount";

/** Every character half an inch wide, so ten fit in five inches. */
function half(): number {
  return 0.5;
}

describe("lineCount", () => {
  it("wraps between words once the text is longer than a line", () => {
    expect(lineCount("12345 7890", 5, half)).toBe(1);
    expect(lineCount("12345 78901", 5, half)).toBe(2);
    expect(lineCount("12345 78901 3456", 5, half)).toBe(2);
    expect(lineCount("12345 78901 34567", 5, half)).toBe(3);
  });

  it("breaks a word longer than a line", () => {
    expect(lineCount("12345678901", 5, half)).toBe(2);
    expect(lineCount("12 12345678901", 5, half)).toBe(3);
    expect(lineCount("123456789012345678901 2", 5, half)).toBe(3);
  });

  it("goes by the width of each character", () => {
    const widthOf = (char: string): number => (char === "i" ? 0.25 : 1);
    expect(lineCount("mm iiii", 4, widthOf)).toBe(1);
    expect(lineCount("mm mmmm", 4, widthOf)).toBe(2);
    expect(lineCount("iiiimmmmi", 4, widthOf)).toBe(2);
  });
});
