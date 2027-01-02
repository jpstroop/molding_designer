import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { lineCount } from "../../../src/ui/export/lineCount";

/** Every character half an inch wide, so ten fit in five inches. */
function half(text: string): number {
  return text.length / 2;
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

  it("goes by the width of the text as a whole, not character by character", () => {
    const fractionsNarrow = (text: string): number =>
      text.length - (text.match(/\d⁄\d/g)?.length ?? 0);
    expect(lineCount("mm 1⁄2", 5, fractionsNarrow)).toBe(1);
    expect(lineCount("mm 142", 5, fractionsNarrow)).toBe(2);
    expect(lineCount("mm 1⁄21⁄21⁄2", 4, fractionsNarrow)).toBe(3);
  });
});
