import { lineCount } from "./lineCount";
import { PRINT_LAYOUT } from "./printLayout";
import { TABLE_HEADER } from "./tableSections";
import type { TableSection } from "./tableSections";
import type { TextMeasure } from "./textMeasure";

const { page, table } = PRINT_LAYOUT;

/** The heights of the element table's rows, in inches. */
export interface TableHeights {
  readonly header: number;
  /** Every row under the header, side headings included, in order. */
  readonly rows: ReadonlyArray<number>;
}

/**
 * Works out the heights of the element table's rows from the widths `measure` gives its texts. The
 * numbers, labels, codes and distances stay on one line, so sizes too long for the width those
 * leave wrap.
 */
export function tableHeights(
  sections: ReadonlyArray<TableSection>,
  { cell, header }: TextMeasure,
): TableHeights {
  const widest = (title: string, texts: ReadonlyArray<string>): number =>
    texts.reduce((most, text) => Math.max(most, cell(text)), header(title));
  const rows = sections.flatMap((section) => section.rows);
  const beside = [
    widest(
      TABLE_HEADER.label,
      sections.flatMap(({ naming }) => naming.labels),
    ),
    widest(
      TABLE_HEADER.code,
      sections.flatMap(({ naming }) => naming.codes),
    ),
    ...(["mark", "across", "down"] as const).map((column) =>
      widest(
        TABLE_HEADER[column],
        rows.map((row) => row[column]),
      ),
    ),
  ];
  const room = beside.reduce(
    (left, width) => left - width - table.columnGap,
    page.width - table.rounding,
  );
  return {
    header: table.row,
    rows: sections.flatMap((section) => [
      ...(section.heading === undefined ? [] : [table.heading]),
      ...section.rows.map(
        ({ sizes }) => table.row + (lineCount(sizes, room, cell) - 1) * table.line,
      ),
    ]),
  };
}
