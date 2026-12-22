import type { PaperSize } from "./printLayout";
import { PRINT_LAYOUT } from "./printLayout";
import { printRound } from "./printLayout";

/** How a profile's drawings go on an upright letter sheet. */
export interface PrintFit {
  /** Whether the drawing is turned a quarter turn, to run along the sheet's long side. */
  readonly sideways: boolean;
  /** The drawing's size on paper as a fraction of full size: 1, or less when shrunk to fit. */
  readonly scale: number;
  /**
   * The room a drawing takes with its caption and any note, before it is turned; never more than
   * one sheet. Undefined for a full-size upright drawing, which can run over several sheets.
   */
  readonly box: PaperSize | undefined;
}

/** The room a fitted drawing's `box` takes on the upright sheet, once turned. */
export function boxOnSheet(box: PaperSize, sideways: boolean): PaperSize {
  return sideways ? { width: box.height, height: box.width } : box;
}

const { page: UPRIGHT, captionHeight, noteHeight } = PRINT_LAYOUT;

const SIDEWAYS: PaperSize = { width: UPRIGHT.height, height: UPRIGHT.width };

const SHRUNK_TEXT = captionHeight + noteHeight;

function shrinkTo(sheet: PaperSize, { width, height }: PaperSize): number {
  return Math.min(sheet.width / width, (sheet.height - SHRUNK_TEXT) / height);
}

/**
 * Fits a drawing of a full size on the sheet: upright when it is no wider than the sheet, however
 * tall; otherwise sideways at full size when it fits that way with its caption; otherwise shrunk
 * to one sheet, whichever way up prints it larger.
 */
export function printFit(size: PaperSize): PrintFit {
  if (size.width <= UPRIGHT.width) return { sideways: false, scale: 1, box: undefined };
  const captioned = printRound(size.height + captionHeight);
  if (size.width <= SIDEWAYS.width && captioned <= SIDEWAYS.height) {
    return { sideways: true, scale: 1, box: { width: size.width, height: captioned } };
  }
  const upright = shrinkTo(UPRIGHT, size);
  const turned = shrinkTo(SIDEWAYS, size);
  const sideways = turned > upright;
  const scale = sideways ? turned : upright;
  return {
    sideways,
    scale,
    box: {
      width: sideways ? SIDEWAYS.width : UPRIGHT.width,
      height: printRound(size.height * scale + SHRUNK_TEXT),
    },
  };
}
