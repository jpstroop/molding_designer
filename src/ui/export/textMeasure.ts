import { PRINT_LAYOUT } from "./printLayout";

/** The widths of texts on one line in the element table, in inches, as this browser draws them. */
export interface TextMeasure {
  /** The width of a cell's text. */
  readonly cell: (text: string) => number;
  /** The width of a column header's text, which is bold. */
  readonly header: (text: string) => number;
}

const CSS_PX_PER_IN = 96;

/**
 * Measures the element table's texts in the font `template` has now; undefined when the browser
 * gives no canvas to measure them on.
 */
export function textMeasure(template: Element): TextMeasure | undefined {
  const context = document.createElement("canvas").getContext("2d");
  if (context === null) return undefined;
  const { fontFamily, fontStyle, fontWeight } = getComputedStyle(template);
  const sized = `${String(PRINT_LAYOUT.table.font * CSS_PX_PER_IN)}px ${fontFamily}`;
  const widthIn =
    (font: string) =>
    (text: string): number => {
      context.font = font;
      return context.measureText(text).width / CSS_PX_PER_IN;
    };
  return {
    cell: widthIn(`${fontStyle} ${fontWeight} ${sized}`),
    header: widthIn(`${fontStyle} bold ${sized}`),
  };
}
