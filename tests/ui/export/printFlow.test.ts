import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { TableRows } from "../../../src/ui/export/ElementTable";
import type { PrintFit } from "../../../src/ui/export/printFit";
import { printFlow } from "../../../src/ui/export/printFlow";
import { PRINT_LAYOUT } from "../../../src/ui/export/printLayout";

const { page, pairGap, tableRow, tableHeading, tableMargins } = PRINT_LAYOUT;

const FEW: TableRows = { elements: 3, headings: 0 };

/** A heading short enough to go above any drawing these tests fit one with. */
const SHORT = 1;

function sideways(width: number, height: number): PrintFit {
  return { sideways: true, scale: 1, box: { width, height } };
}

describe("printFlow", () => {
  it("leaves the table after full-size upright drawings, however long it is", () => {
    const upright: PrintFit = { sideways: false, scale: 1, box: undefined };
    expect(printFlow(upright, { elements: 60, headings: 3 }, page.height)).toEqual({
      paired: false,
      tableFirst: false,
    });
  });

  it("puts two drawings side by side up to the sheet's width, after the table", () => {
    const widest = (page.width - pairGap) / 2;
    expect(printFlow(sideways(8, widest), FEW, SHORT)).toEqual({ paired: true, tableFirst: true });
    expect(printFlow(sideways(8, widest + 0.001), FEW, SHORT)).toEqual({
      paired: false,
      tableFirst: false,
    });
  });

  it("never pairs drawings shrunk upright to the sheet's width", () => {
    const fit: PrintFit = { sideways: false, scale: 0.5, box: { width: 7.5, height: 3 } };
    expect(printFlow(fit, FEW, SHORT).paired).toBe(false);
  });

  it("puts the table under the second drawing only while all of it fits there", () => {
    const rows: TableRows = { elements: 4, headings: 2 };
    const longest = page.height - tableMargins - 5 * tableRow - 2 * tableHeading;
    expect(printFlow(sideways(longest - 0.001, 5), rows, SHORT).tableFirst).toBe(false);
    expect(printFlow(sideways(longest + 0.001, 5), rows, SHORT).tableFirst).toBe(true);
  });

  it("keeps the table last only while the heading fits above the first drawing", () => {
    const heading = 2;
    const longest = page.height - heading;
    expect(printFlow(sideways(longest - 0.001, 5), FEW, heading).tableFirst).toBe(false);
    expect(printFlow(sideways(longest + 0.001, 5), FEW, heading).tableFirst).toBe(true);
  });
});
