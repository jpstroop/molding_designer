import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { PRINT_LAYOUT } from "../../../src/ui/export/printLayout";
import { textMeasure } from "../../../src/ui/export/textMeasure";
import { CHAR_WIDTH } from "../../support/canvas";
import { WIDE_FONT } from "../../support/canvas";
import { withoutCanvas } from "../../support/canvas";

const { font: labelFont, noteFont, heading } = PRINT_LAYOUT;
const { font } = PRINT_LAYOUT.table;

function template(fontFamily: string): HTMLElement {
  render(<section aria-label="Template" style={{ fontFamily }} />);
  return screen.getByRole("region", { name: "Template" });
}

describe("textMeasure", () => {
  it("measures a cell's text, and a header's in bold, at the table's size in inches", () => {
    const measure = textMeasure(template("Plain"));
    expect(measure?.cell("1⁄2″")).toBeCloseTo(4 * font * CHAR_WIDTH.regular);
    expect(measure?.header("Code")).toBeCloseTo(4 * font * CHAR_WIDTH.bold);
    expect(measure?.cell("1⁄2″")).toBeCloseTo(4 * font * CHAR_WIDTH.regular);
  });

  it("measures the name, captions and labels at their own sizes, the name in bold", () => {
    const measure = textMeasure(template("Plain"));
    expect(measure?.name("BEAD")).toBeCloseTo(4 * heading.nameFont * CHAR_WIDTH.bold);
    expect(measure?.caption("This")).toBeCloseTo(4 * noteFont * CHAR_WIDTH.regular);
    expect(measure?.label("1″ on")).toBeCloseTo(5 * labelFont * CHAR_WIDTH.regular);
  });

  it("measures in the template's font", () => {
    expect(textMeasure(template(WIDE_FONT))?.cell("1⁄2″")).toBeCloseTo(4 * font * CHAR_WIDTH.wide);
  });

  it("gives no measure without a canvas", () => {
    withoutCanvas();
    expect(textMeasure(template("Plain"))).toBeUndefined();
  });
});
