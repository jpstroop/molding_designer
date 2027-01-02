import { lineCount } from "./lineCount";
import { PRINT_LAYOUT } from "./printLayout";
import type { TableSection } from "./tableSections";

const { page, table } = PRINT_LAYOUT;

function longest(texts: ReadonlyArray<string>): number {
  return texts.reduce((most, { length }) => Math.max(most, length), 0);
}

/**
 * Estimates the height of the element table with fitted drawings, in inches, with the room around
 * it and the closing line. The labels and codes stay on one line, so sizes too long for the width
 * those leave wrap.
 */
export function tableHeight(sections: ReadonlyArray<TableSection>): number {
  const labels = longest(sections.flatMap(({ naming }) => naming.labels));
  const codes = longest(sections.flatMap(({ naming }) => naming.codes));
  const room = page.width - table.otherColumns - labels * table.labelChar - codes * table.codeChar;
  const rows = sections.flatMap((section) => section.rows);
  const wrapped = rows.reduce((n, r) => n + lineCount(r.sizes, table.sizesChar, room) - 1, 0);
  const headings = sections.filter(({ heading }) => heading !== undefined).length;
  return (
    table.margins + (rows.length + 1) * table.row + wrapped * table.line + headings * table.heading
  );
}
