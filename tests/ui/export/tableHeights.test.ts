import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { describeProfile } from "../../../src/ui/state/profileDescription";
import { ONE_SIDED } from "../../../src/core/sides";
import { PRINT_LAYOUT } from "../../../src/ui/export/printLayout";
import { tableHeights } from "../../../src/ui/export/tableHeights";
import type { TableSection } from "../../../src/ui/export/tableSections";
import type { TextMeasure } from "../../../src/ui/export/textMeasure";
import { START } from "../../../src/ui/state/sample";

const { page, table } = PRINT_LAYOUT;
const { naming: NAMING } = describeProfile({ left: START, right: ONE_SIDED }).analysis;

/** The width of the text at the stand-in size, an "i" or a space being narrower than anything else. */
function textWidth(text: string): number {
  return Array.from(text).reduce((sum, char) => sum + (/[i ]/.test(char) ? 0.02 : 0.07), 0);
}

const MEASURE: TextMeasure = {
  name: textWidth,
  cell: textWidth,
  header: (text) => 1.1 * textWidth(text),
  caption: textWidth,
  label: textWidth,
};

/** What stands beside the sizes in each row of a section. */
interface Naming {
  readonly label: string;
  readonly code: string;
  readonly mark: string;
  readonly across: string;
  readonly down: string;
}

const SHORT: Naming = { label: "COVE", code: "F", mark: "1", across: "0″", down: "0″" };

/** A section of one row for each of `sizes`, all with the same label, code and mark. */
function section(
  { label, code, ...beside }: Naming,
  sizes: ReadonlyArray<string>,
  heading?: string,
): TableSection {
  return {
    heading,
    naming: { ...NAMING, labels: sizes.map(() => label), codes: sizes.map(() => code) },
    rows: sizes.map((text, id) => ({ id, ...beside, sizes: text })),
  };
}

/** The room for sizes beside the header and a short label and code. */
const ROOM =
  page.width -
  5 * table.columnGap -
  table.rounding -
  MEASURE.header("#") -
  MEASURE.header("Element") -
  MEASURE.header("Code") -
  MEASURE.header("Across") -
  MEASURE.header("Down");

/** The most one-letter words of sizes that fit on a line in {@link ROOM}. */
const FULL = Array.from(
  { length: Math.floor((ROOM + textWidth(" ")) / textWidth("b ")) },
  () => "b",
).join(" ");

const ONE_LINE = table.row;
const TWO_LINES = table.row + table.line;

function rowHeights(sections: ReadonlyArray<TableSection>): ReadonlyArray<number> {
  return tableHeights(sections, MEASURE).rows;
}

describe("tableHeights", () => {
  it("gives the header, every element's row and the side headings, in order", () => {
    const sections = [section(SHORT, ["a", "b"], "Left side"), section(SHORT, ["c"], "Right side")];
    expect(tableHeights(sections, MEASURE)).toEqual({
      header: table.row,
      rows: [table.heading, ONE_LINE, ONE_LINE, table.heading, ONE_LINE],
    });
    expect(rowHeights([section(SHORT, ["a"])])).toEqual([ONE_LINE]);
  });

  it("allows for another line in each row whose sizes wrap", () => {
    expect(rowHeights([section(SHORT, [FULL, FULL])])).toEqual([ONE_LINE, ONE_LINE]);
    expect(rowHeights([section(SHORT, [`${FULL} b b`, FULL])])).toEqual([TWO_LINES, ONE_LINE]);
    expect(rowHeights([section(SHORT, [`${FULL} ${FULL} b b`])])).toEqual([
      table.row + 2 * table.line,
    ]);
  });

  it.each([
    { column: "label", naming: { ...SHORT, label: "raised BACK SCOTIA" } },
    { column: "code", naming: { ...SHORT, code: "rsSb-dF" } },
    { column: "number", naming: { ...SHORT, mark: "1000" } },
    { column: "distance across", naming: { ...SHORT, across: "1 1⁄8″ to 15⁄16″" } },
    { column: "distance down", naming: { ...SHORT, down: "1⁄8″ above to 5⁄8″" } },
  ])("leaves the sizes less room beside the widest $column in any section", ({ naming }) => {
    const sections = [section(SHORT, [FULL]), section(naming, ["c"])];
    expect(rowHeights(sections)).toEqual([TWO_LINES, ONE_LINE]);
  });

  it("goes by the width of the sizes' characters, not how many there are", () => {
    const narrow = FULL.replaceAll("b", "i");
    const longer = `${narrow} ${narrow.slice(0, narrow.length / 2)}`;
    expect(rowHeights([section(SHORT, [longer])])).toEqual([ONE_LINE]);
  });
});
