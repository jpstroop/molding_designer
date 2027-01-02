import { lineCount } from "./lineCount";
import { PRINT_LAYOUT } from "./printLayout";
import { TABLE_HEADER } from "./tableSections";
import type { TableSection } from "./tableSections";
import type { TextMeasure } from "./textMeasure";

const { page, table } = PRINT_LAYOUT;

/**
 * Works out the height of the element table with fitted drawings, in inches, with the room around
 * it and the closing line, from the widths `measure` gives its texts. The numbers, labels and codes
 * stay on one line, so sizes too long for the width those leave wrap.
 */
export function tableHeight(
  sections: ReadonlyArray<TableSection>,
  { cell, header }: TextMeasure,
): number {
  const widest = (title: string, texts: ReadonlyArray<string>): number =>
    texts.reduce((most, text) => Math.max(most, cell(text)), header(title));
  const rows = sections.flatMap((section) => section.rows);
  const marks = rows.map(({ mark }) => mark);
  const labels = sections.flatMap(({ naming }) => naming.labels);
  const codes = sections.flatMap(({ naming }) => naming.codes);
  const room =
    page.width -
    table.columnGaps -
    table.rounding -
    widest(TABLE_HEADER.mark, marks) -
    widest(TABLE_HEADER.label, labels) -
    widest(TABLE_HEADER.code, codes);
  const wrapped = rows.reduce((n, { sizes }) => n + lineCount(sizes, room, cell) - 1, 0);
  const headings = sections.filter(({ heading }) => heading !== undefined).length;
  return (
    table.margins + (rows.length + 1) * table.row + wrapped * table.line + headings * table.heading
  );
}
