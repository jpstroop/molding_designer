import { lineCount } from "./lineCount";
import { PRINT_LAYOUT } from "./printLayout";
import { TABLE_HEADER } from "./tableSections";
import type { TableSection } from "./tableSections";
import { charWidth } from "./textWidth";
import { textWidth } from "./textWidth";

const { page, table } = PRINT_LAYOUT;

function widest(header: string, texts: ReadonlyArray<string>): number {
  return texts.reduce((most, text) => Math.max(most, textWidth(text)), textWidth(header));
}

/**
 * Estimates the height of the element table with fitted drawings, in inches, with the room around
 * it and the closing line. The numbers, labels and codes stay on one line, so sizes too long for
 * the width those leave wrap. It errs tall: a row that only just fits can count as two lines where
 * the browser draws fractions narrower.
 */
export function tableHeight(sections: ReadonlyArray<TableSection>): number {
  const rows = sections.flatMap((section) => section.rows);
  const marks = rows.map(({ mark }) => mark);
  const labels = sections.flatMap(({ naming }) => naming.labels);
  const codes = sections.flatMap(({ naming }) => naming.codes);
  const room =
    page.width -
    table.columnGaps -
    widest(TABLE_HEADER.mark, marks) -
    widest(TABLE_HEADER.label, labels) -
    widest(TABLE_HEADER.code, codes);
  const wrapped = rows.reduce((n, { sizes }) => n + lineCount(sizes, room, charWidth) - 1, 0);
  const headings = sections.filter(({ heading }) => heading !== undefined).length;
  return (
    table.margins + (rows.length + 1) * table.row + wrapped * table.line + headings * table.heading
  );
}
