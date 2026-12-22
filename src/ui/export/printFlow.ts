import type { TableRows } from "./ElementTable";
import type { PrintFit } from "./printFit";
import { boxOnSheet } from "./printFit";
import { PRINT_LAYOUT } from "./printLayout";

/** The order of a template's parts over its sheets. */
export interface PrintFlow {
  /** Whether the two drawings go side by side on one sheet. */
  readonly paired: boolean;
  /** Whether the element table comes before the drawings, after the heading. */
  readonly tableFirst: boolean;
}

const { page, pairGap, tableRow, tableHeading, tableMargins } = PRINT_LAYOUT;

/**
 * Orders the template to take the fewest sheets. Full-size upright drawings keep the table after
 * them. Fitted drawings go side by side when both fit across a sheet, with the table after the
 * heading. Otherwise each takes a sheet: the table goes under the second one when all of it fits
 * there and the heading, `heading` inches tall, fits above the first one. When either doesn't fit,
 * the table goes after the heading, so the heading never takes a sheet by itself.
 */
export function printFlow(
  { box, sideways }: PrintFit,
  rows: TableRows,
  heading: number,
): PrintFlow {
  if (box === undefined) return { paired: false, tableFirst: false };
  const { width, height } = boxOnSheet(box, sideways);
  const paired = 2 * width + pairGap <= page.width;
  const table = tableMargins + (rows.elements + 1) * tableRow + rows.headings * tableHeading;
  return { paired, tableFirst: paired || height + Math.max(heading, table) > page.height };
}
