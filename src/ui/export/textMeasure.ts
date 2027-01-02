import { PRINT_LAYOUT } from "./printLayout";

/** The widths of the template's texts on one line, in inches, as this browser draws them. */
export interface TextMeasure {
  /** The width of the profile's name in the heading. */
  readonly name: (text: string) => number;
  /** The width of a cell's text in the element table. */
  readonly cell: (text: string) => number;
  /** The width of a column header's text, which is bold. */
  readonly header: (text: string) => number;
  /** The width of a drawing's caption. */
  readonly caption: (text: string) => number;
  /** The width of a full-size drawing's label. */
  readonly label: (text: string) => number;
}

const CSS_PX_PER_IN = 96;

/**
 * Measures the template's texts in the font `template` has now; undefined when the browser
 * gives no canvas to measure them on.
 */
export function textMeasure(template: Element): TextMeasure | undefined {
  const context = document.createElement("canvas").getContext("2d");
  if (context === null) return undefined;
  const { fontFamily, fontStyle, fontWeight } = getComputedStyle(template);
  const widthIn =
    (weight: string, size: number) =>
    (text: string): number => {
      context.font = `${fontStyle} ${weight} ${String(size * CSS_PX_PER_IN)}px ${fontFamily}`;
      return context.measureText(text).width / CSS_PX_PER_IN;
    };
  return {
    name: widthIn("bold", PRINT_LAYOUT.heading.nameFont),
    cell: widthIn(fontWeight, PRINT_LAYOUT.table.font),
    header: widthIn("bold", PRINT_LAYOUT.table.font),
    caption: widthIn(fontWeight, PRINT_LAYOUT.noteFont),
    label: widthIn(fontWeight, PRINT_LAYOUT.font),
  };
}
