import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { describeProfile } from "../../../src/ui/state/profileDescription";
import { ONE_SIDED } from "../../../src/core/sides";
import { PRINT_LAYOUT } from "../../../src/ui/export/printLayout";
import { tableHeight } from "../../../src/ui/export/tableHeight";
import type { TableSection } from "../../../src/ui/export/tableSections";
import { START } from "../../../src/ui/state/sample";

const { page, table } = PRINT_LAYOUT;
const { naming: NAMING } = describeProfile({ left: START, right: ONE_SIDED }).analysis;

/** A section of one row for each of `sizes`, its longest label `label` letters, its codes one. */
function section(label: number, sizes: ReadonlyArray<string>, heading?: string): TableSection {
  return {
    heading,
    naming: { ...NAMING, labels: sizes.map(() => "A".repeat(label)), codes: sizes.map(() => "A") },
    rows: sizes.map((text, id) => ({ id, mark: "1", sizes: text })),
  };
}

/** The most characters of sizes that fit on a line beside labels of `label` letters. */
function room(label: number): number {
  const width = page.width - table.otherColumns - label * table.labelChar - table.codeChar;
  return Math.floor(width / table.sizesChar);
}

describe("tableHeight", () => {
  it("counts the header, every element's row and the side headings", () => {
    const sections = [section(6, ["a", "b"], "Left side"), section(6, ["c"], "Right side")];
    expect(tableHeight(sections)).toBeCloseTo(table.margins + 4 * table.row + 2 * table.heading);
    expect(tableHeight([section(6, ["a"])])).toBeCloseTo(table.margins + 2 * table.row);
  });

  it("allows for another line in each row whose sizes wrap", () => {
    const full = `${"b".repeat(40)} ${"b".repeat(room(6) - 41)}`;
    const oneLine = tableHeight([section(6, [full, full])]);
    expect(oneLine).toBeCloseTo(table.margins + 3 * table.row);
    expect(tableHeight([section(6, [`${full}b`, full])])).toBeCloseTo(oneLine + table.line);
    expect(tableHeight([section(6, [`${full}b`, `${full}b`])])).toBeCloseTo(
      oneLine + 2 * table.line,
    );
  });

  it("leaves the sizes less room beside the longest label in any section", () => {
    const full = `${"b".repeat(40)} ${"b".repeat(room(6) - 41)}`;
    const sections = [section(6, [full]), section(26, ["c"])];
    expect(tableHeight(sections)).toBeCloseTo(table.margins + 3 * table.row + table.line);
  });
});
