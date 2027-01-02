import type { PrintFit } from "./printFit";
import { boxOnSheet } from "./printFit";
import type { PaperSize } from "./printLayout";
import { PRINT_LAYOUT } from "./printLayout";
import { sheetCount } from "./sheetCount";
import type { SheetPart } from "./sheetCount";
import type { TableHeights } from "./tableHeights";

/** The order of a template's parts over its sheets. */
export interface PrintFlow {
  /** Whether the two drawings go side by side, in place of one under the other. */
  readonly paired: boolean;
  /** Whether the element table comes before the drawings, after the heading. */
  readonly tableFirst: boolean;
}

/** What a template prints, in inches. */
export interface PrintParts {
  /** The drawing's size at full size, and how it goes on the sheet. */
  readonly size: PaperSize;
  readonly fit: PrintFit;
  /** What the browser's text measures give; undefined when it can't measure text. */
  readonly measured: MeasuredParts | undefined;
}

/** The sizes of a template's parts that depend on its font, in inches. */
export interface MeasuredParts {
  /** The heading's height. */
  readonly heading: number;
  readonly table: TableHeights;
  /** The widths of the two drawings' captions. */
  readonly captions: readonly [number, number];
}

const { page, pairGap, margins } = PRINT_LAYOUT;

const NOTE: SheetPart = {
  blocks: [PRINT_LAYOUT.noteLine],
  above: margins.aroundTable,
  below: margins.text,
};

/** Full-size upright drawings with their captions, which keep their margins side by side. */
function uprightDrawings({ height }: PaperSize, paired: boolean): ReadonlyArray<SheetPart> {
  const { aboveFigure: above, belowFigure: below } = margins;
  const captioned = height + PRINT_LAYOUT.noteLine;
  if (paired) return [{ blocks: [above + captioned + below] }];
  const drawing = { blocks: [captioned], above, below };
  return [drawing, drawing];
}

/** Whether full-size upright drawings fit side by side on the sheet, each over its caption. */
function uprightPair({ width }: PaperSize, [own, mirrored]: MeasuredParts["captions"]): boolean {
  return Math.max(width, own) + pairGap + Math.max(width, mirrored) <= page.width;
}

/**
 * Orders the template to take the fewest sheets, the table and its closing line going before or
 * after the drawings, which go side by side when both fit across a sheet. Between orders that take
 * as many, full-size upright drawings keep the table after them. Fitted ones side by side have it
 * before them; otherwise each takes a sheet, and the table goes after them only when all of it fits
 * under the second one and the heading fits above the first, so the heading doesn't take a sheet by
 * itself. Where the text can't be measured, the table goes after upright drawings and before fitted
 * ones.
 */
export function printFlow({ size, fit, measured }: PrintParts): PrintFlow {
  const { box, sideways } = fit;
  const onSheet = box && boxOnSheet(box, sideways);
  const fittedPair = onSheet !== undefined && 2 * onSheet.width + pairGap <= page.width;
  if (measured === undefined) {
    return { paired: onSheet === undefined || fittedPair, tableFirst: onSheet !== undefined };
  }
  const { table, captions } = measured;
  const paired = onSheet === undefined ? uprightPair(size, captions) : fittedPair;
  const drawings =
    onSheet === undefined
      ? uprightDrawings(size, paired)
      : Array.from({ length: paired ? 1 : 2 }, () => ({ blocks: [onSheet.height] }));
  const heading: SheetPart = { blocks: [measured.heading], below: margins.belowHeading };
  const [first = 0, ...rest] = table.rows;
  const rows: SheetPart = { blocks: [table.header + first, ...rest], repeated: table.header };
  const before = sheetCount([heading, NOTE, rows, ...drawings]);
  const after = sheetCount([heading, ...drawings, { ...rows, above: margins.aroundTable }, NOTE]);
  const evenlyBefore = onSheet !== undefined && (paired || after > drawings.length);
  return { paired, tableFirst: evenlyBefore ? before <= after : before < after };
}
