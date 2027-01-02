import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { printFit } from "../../../src/ui/export/printFit";
import { printFlow } from "../../../src/ui/export/printFlow";
import type { PrintFlow } from "../../../src/ui/export/printFlow";
import type { MeasuredParts } from "../../../src/ui/export/printFlow";
import { PRINT_LAYOUT } from "../../../src/ui/export/printLayout";

const { page, pairGap, captionHeight, noteLine, margins } = PRINT_LAYOUT;

/** A heading, captions and a one-row table, short enough to go with any drawing tried here. */
const SHORT: MeasuredParts = {
  heading: 1,
  table: { header: 0.2, rows: [0.2] },
  captions: [3, 2],
};

/** A table of `rows` rows, half an inch each, and the header. */
function halfInchRows(rows: number): MeasuredParts["table"] {
  return { header: 0.5, rows: Array.from({ length: rows }, () => 0.5) };
}

function flow(width: number, height: number, measured?: MeasuredParts): PrintFlow {
  const size = { width, height };
  return printFlow({ size, fit: printFit(size), measured });
}

describe("printFlow, for full-size upright drawings", () => {
  it("puts them side by side while both fit across with their captions, before the table", () => {
    const widest = (page.width - pairGap) / 2;
    expect(flow(widest, 2, SHORT)).toEqual({ paired: true, tableFirst: false });
    expect(flow(widest + 0.001, 2, SHORT)).toEqual({ paired: false, tableFirst: false });
    const long = page.width - pairGap - 3;
    expect(flow(3, 2, { ...SHORT, captions: [long, 2] }).paired).toBe(true);
    expect(flow(3, 2, { ...SHORT, captions: [long + 0.001, 2] }).paired).toBe(false);
  });

  it("puts the table before them only when that takes fewer sheets", () => {
    expect(flow(5, 4.3, { ...SHORT, table: halfInchRows(8) }).tableFirst).toBe(false);
    expect(flow(5, 4.3, { ...SHORT, table: halfInchRows(12) }).tableFirst).toBe(true);
    expect(flow(5, 6, { ...SHORT, table: halfInchRows(12) }).tableFirst).toBe(false);
  });

  it("allows for their captions and margins when counting sheets", () => {
    const room = page.height - 2 * noteLine - margins.belowFigure;
    const table = halfInchRows(12);
    expect(flow(5, room / 2 - 0.001, { ...SHORT, table }).tableFirst).toBe(true);
    expect(flow(5, room / 2 + 0.001, { ...SHORT, table }).tableFirst).toBe(false);
  });

  it("keeps the table after them when the text can't be measured", () => {
    expect(flow(5, 4)).toEqual({ paired: true, tableFirst: false });
  });
});

describe("printFlow, for fitted drawings", () => {
  /** The room under a drawing this wide at full size, turned sideways. */
  const under = (width: number): number => page.height - width;

  /** A table that with its margin and line of notes takes `room`. */
  function tableTaking(room: number): MeasuredParts {
    const rows = [room - 0.2 - noteLine - 2 * margins.aroundTable];
    return { ...SHORT, table: { header: 0.2, rows } };
  }

  it("puts two drawings side by side up to the sheet's width, after the table", () => {
    const widest = (page.width - pairGap) / 2 - captionHeight;
    expect(flow(8, widest - 0.001, SHORT)).toEqual({ paired: true, tableFirst: true });
    expect(flow(8, widest + 0.001, SHORT)).toEqual({ paired: false, tableFirst: false });
  });

  it("never pairs drawings shrunk upright to the sheet's width", () => {
    expect(flow(11.05, 13.3, SHORT).paired).toBe(false);
  });

  it("puts the table under the second drawing only while all of it fits there", () => {
    expect(flow(8, 5, tableTaking(under(8) - 0.001)).tableFirst).toBe(false);
    expect(flow(8, 5, tableTaking(under(8) + 0.001)).tableFirst).toBe(true);
  });

  it("keeps the table last only while the heading fits above the first drawing", () => {
    expect(
      flow(8, 5, { ...SHORT, heading: under(8) - margins.belowHeading + 0.001 }).tableFirst,
    ).toBe(true);
    const heading = under(8) - margins.belowHeading - 0.001;
    expect(flow(8, 5, { ...SHORT, heading }).tableFirst).toBe(false);
  });

  it("lets a table that spills from either place go last when that takes fewer sheets", () => {
    expect(flow(8, 5, { ...SHORT, heading: 1.5, table: halfInchRows(12) }).tableFirst).toBe(true);
    expect(flow(8, 5, { ...SHORT, heading: 1.5, table: halfInchRows(20) }).tableFirst).toBe(false);
    expect(flow(8, 2, { ...SHORT, heading: 1.7, table: halfInchRows(18) })).toEqual({
      paired: true,
      tableFirst: false,
    });
  });

  it("puts the table first when the text can't be measured", () => {
    expect(flow(8, 2)).toEqual({ paired: true, tableFirst: true });
    expect(flow(8, 5)).toEqual({ paired: false, tableFirst: true });
  });
});
