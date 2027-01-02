import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ELEMENT_TYPES } from "../../../src/core/elementType";
import { TYPE_INFO } from "../../../src/core/elementType";
import { PRINT_LAYOUT } from "../../../src/ui/export/printLayout";
import { charWidth } from "../../../src/ui/export/textWidth";
import { textWidth } from "../../../src/ui/export/textWidth";

const { charWidths, otherCharWidth } = PRINT_LAYOUT.table;

describe("charWidth", () => {
  it("gives a character its group's width, and any other the widest letter's", () => {
    const [narrowest] = charWidths;
    expect(charWidth(narrowest.chars)).toBe(narrowest.width);
    expect(charWidth("i")).toBe(charWidth("l"));
    expect(charWidth("W")).toBe(otherCharWidth);
    expect(otherCharWidth).toBeGreaterThan(Math.max(...charWidths.map(({ width }) => width)));
  });

  it("lists each character once", () => {
    const chars = charWidths.flatMap((group) => Array.from(group.chars));
    expect(new Set(chars).size).toBe(chars.length);
  });

  it("knows every letter of the elements' codes", () => {
    for (const type of ELEMENT_TYPES) {
      expect(charWidth(TYPE_INFO[type].code)).toBeLessThan(otherCharWidth);
    }
  });
});

describe("textWidth", () => {
  it("adds up the widths of its characters", () => {
    expect(textWidth("")).toBe(0);
    expect(textWidth("WW")).toBeCloseTo(2 * otherCharWidth);
    expect(textWidth("Wi 1⁄8″")).toBeCloseTo(
      Array.from("Wi 1⁄8″", charWidth).reduce((sum, width) => sum + width),
    );
  });
});
