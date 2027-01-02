import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { PRINT_LAYOUT } from "../../../src/ui/export/printLayout";
import { sheetCount } from "../../../src/ui/export/sheetCount";

const SHEET = PRINT_LAYOUT.page.height;

describe("sheetCount", () => {
  it("fills a sheet before starting another", () => {
    expect(sheetCount([{ blocks: [SHEET - 4] }, { blocks: [4] }])).toBe(1);
    expect(sheetCount([{ blocks: [SHEET - 4] }, { blocks: [4.01] }])).toBe(2);
  });

  it("keeps each block whole, moving one that doesn't fit to the next sheet", () => {
    expect(sheetCount([{ blocks: [6, 6, 6] }])).toBe(3);
    expect(sheetCount([{ blocks: [6, 4, 6, 4] }])).toBe(2);
  });

  it("repeats a part's header on each sheet it runs on to, and not for the next part", () => {
    const rows = Array.from({ length: 2 * SHEET }, () => 1);
    expect(sheetCount([{ blocks: rows }])).toBe(2);
    expect(sheetCount([{ blocks: rows, repeated: 1 }])).toBe(3);
    expect(sheetCount([{ blocks: [SHEET], repeated: 1 }, { blocks: [SHEET] }])).toBe(2);
  });

  it("counts the wider of two margins that meet", () => {
    const above = { blocks: [5], below: 1 };
    expect(sheetCount([above, { blocks: [4], above: 0.5 }])).toBe(1);
    expect(sheetCount([above, { blocks: [4], above: 1.01 }])).toBe(2);
    expect(sheetCount([above, { blocks: [4.01] }])).toBe(2);
  });

  it("leaves out margins at the ends of a sheet", () => {
    expect(sheetCount([{ blocks: [SHEET], above: 1, below: 1 }])).toBe(1);
    const second = { blocks: [SHEET], above: 1, below: 1 };
    expect(sheetCount([{ blocks: [SHEET], below: 1 }, second])).toBe(2);
  });

  it("runs a block taller than a sheet over as many as it needs", () => {
    expect(sheetCount([{ blocks: [2.5 * SHEET] }, { blocks: [0.5 * SHEET] }])).toBe(3);
    expect(sheetCount([{ blocks: [2.5 * SHEET] }, { blocks: [0.6 * SHEET] }])).toBe(4);
  });
});
