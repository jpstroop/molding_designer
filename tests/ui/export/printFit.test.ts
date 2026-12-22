import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { boxOnSheet } from "../../../src/ui/export/printFit";
import { printFit } from "../../../src/ui/export/printFit";
import { PRINT_LAYOUT } from "../../../src/ui/export/printLayout";

const { captionHeight, noteHeight } = PRINT_LAYOUT;
const TEXT = captionHeight + noteHeight;

describe("printFit", () => {
  it("prints upright at full size up to the sheet's width, however tall", () => {
    const upright = { sideways: false, scale: 1, box: undefined };
    expect(printFit({ width: 7.5, height: 2 })).toEqual(upright);
    expect(printFit({ width: 7.5, height: 40 })).toEqual(upright);
  });

  it("turns a wider drawing sideways at full size, up to the sheet's length", () => {
    for (const width of [7.5001, 10]) {
      expect(printFit({ width, height: 2 })).toEqual({
        sideways: true,
        scale: 1,
        box: { width, height: 2 + captionHeight },
      });
    }
  });

  it("turns a drawing sideways only while it and its caption fit across the sheet", () => {
    const height = 7.5 - captionHeight;
    expect(printFit({ width: 9, height })).toMatchObject({ sideways: true, scale: 1 });
    expect(printFit({ width: 9, height: height + 0.0001 }).scale).toBeLessThan(1);
  });

  it("shrinks a longer drawing sideways to the sheet's length", () => {
    expect(printFit({ width: 10.0001, height: 2 }).scale).toBeLessThan(1);
    const fit = printFit({ width: 20, height: 4 });
    expect(fit).toMatchObject({ sideways: true, scale: 0.5 });
    expect(fit.box?.width).toBe(10);
    expect(fit.box?.height).toBeCloseTo(2 + TEXT);
  });

  it("shrinks a drawing upright when it prints larger that way", () => {
    const fit = printFit({ width: 15, height: 18 });
    expect(fit).toMatchObject({ sideways: false, scale: 0.5 });
    expect(fit.box?.width).toBe(7.5);
    expect(fit.box?.height).toBeCloseTo(9 + TEXT);
  });

  it("keeps every fitted drawing, with its caption and note, on one sheet", () => {
    for (let width = 7.6; width < 40; width += 0.7) {
      for (let height = 1; height < 40; height += 0.7) {
        const { sideways, scale, box } = printFit({ width, height });
        const [across, along] = sideways ? [10, 7.5] : [7.5, 10];
        expect(width * scale).toBeLessThanOrEqual((box?.width ?? 0) + 1e-9);
        expect(box?.width).toBeLessThanOrEqual(across);
        expect(box?.height).toBeLessThanOrEqual(along);
        expect(box?.height).toBeGreaterThan(height * scale + captionHeight - 1e-3);
      }
    }
  });
});

describe("boxOnSheet", () => {
  it("swaps a sideways drawing's width and height, and leaves an upright one's", () => {
    expect(boxOnSheet({ width: 9, height: 3 }, true)).toEqual({ width: 3, height: 9 });
    expect(boxOnSheet({ width: 7.5, height: 9 }, false)).toEqual({ width: 7.5, height: 9 });
  });
});
