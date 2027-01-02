import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { describeProfile } from "../../../src/ui/state/profileDescription";
import { ONE_SIDED } from "../../../src/core/sides";
import { PRINT_LAYOUT } from "../../../src/ui/export/printLayout";
import { tableHeight } from "../../../src/ui/export/tableHeight";
import type { TableSection } from "../../../src/ui/export/tableSections";
import type { TextMeasure } from "../../../src/ui/export/textMeasure";
import { START } from "../../../src/ui/state/sample";

const { page, table } = PRINT_LAYOUT;
const { naming: NAMING } = describeProfile({ left: START, right: ONE_SIDED }).analysis;

/** The width of the text at the stand-in size, an "i" or a space being narrower than anything else. */
function textWidth(text: string): number {
  return Array.from(text).reduce((sum, char) => sum + (/[i ]/.test(char) ? 0.02 : 0.07), 0);
}

const MEASURE: TextMeasure = { cell: textWidth, header: (text) => 1.1 * textWidth(text) };

/** What stands beside the sizes in each row of a section. */
interface Naming {
  readonly label: string;
  readonly code: string;
  readonly mark: string;
}

const SHORT: Naming = { label: "COVE", code: "F", mark: "1" };

/** A section of one row for each of `sizes`, all with the same label, code and mark. */
function section(
  { label, code, mark }: Naming,
  sizes: ReadonlyArray<string>,
  heading?: string,
): TableSection {
  return {
    heading,
    naming: { ...NAMING, labels: sizes.map(() => label), codes: sizes.map(() => code) },
    rows: sizes.map((text, id) => ({ id, mark, sizes: text })),
  };
}

/** The room for sizes beside the header and a short label and code. */
const ROOM =
  page.width -
  table.columnGaps -
  table.rounding -
  MEASURE.header("#") -
  MEASURE.header("Element") -
  MEASURE.header("Code");

/** The most one-letter words of sizes that fit on a line in {@link ROOM}. */
const FULL = Array.from(
  { length: Math.floor((ROOM + textWidth(" ")) / textWidth("b ")) },
  () => "b",
).join(" ");

/** The height of a table of this many rows under no heading, this many of them on two lines. */
function height(rows: number, wrapped: number): number {
  return table.margins + (rows + 1) * table.row + wrapped * table.line;
}

describe("tableHeight", () => {
  it("counts the header, every element's row and the side headings", () => {
    const sections = [section(SHORT, ["a", "b"], "Left side"), section(SHORT, ["c"], "Right side")];
    expect(tableHeight(sections, MEASURE)).toBeCloseTo(height(3, 0) + 2 * table.heading);
    expect(tableHeight([section(SHORT, ["a"])], MEASURE)).toBeCloseTo(height(1, 0));
  });

  it("allows for another line in each row whose sizes wrap", () => {
    expect(tableHeight([section(SHORT, [FULL, FULL])], MEASURE)).toBeCloseTo(height(2, 0));
    expect(tableHeight([section(SHORT, [`${FULL} b b`, FULL])], MEASURE)).toBeCloseTo(height(2, 1));
    expect(tableHeight([section(SHORT, [`${FULL} b b`, `${FULL} b b`])], MEASURE)).toBeCloseTo(
      height(2, 2),
    );
  });

  it.each([
    { column: "label", naming: { ...SHORT, label: "raised BACK SCOTIA" } },
    { column: "code", naming: { ...SHORT, code: "rsSb-dF" } },
    { column: "number", naming: { ...SHORT, mark: "1000" } },
  ])("leaves the sizes less room beside the widest $column in any section", ({ naming }) => {
    const sections = [section(SHORT, [FULL]), section(naming, ["c"])];
    expect(tableHeight(sections, MEASURE)).toBeCloseTo(height(2, 1));
  });

  it("goes by the width of the sizes' characters, not how many there are", () => {
    const narrow = FULL.replaceAll("b", "i");
    expect(
      tableHeight([section(SHORT, [`${narrow} ${narrow.slice(0, narrow.length / 2)}`])], MEASURE),
    ).toBeCloseTo(height(1, 0));
  });
});
