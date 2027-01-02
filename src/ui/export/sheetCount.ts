import { PRINT_LAYOUT } from "./printLayout";

/** A part of the template, in inches, with room for a sheet to end only between its blocks. */
export interface SheetPart {
  /** The heights of what stays whole, in order. */
  readonly blocks: ReadonlyArray<number>;
  /** The height repeated at the top of each sheet the part runs on to, as a table's header is. */
  readonly repeated?: number;
  /** The margins around the part. The wider of two that meet counts, and none at a sheet's ends. */
  readonly above?: number;
  readonly below?: number;
}

const SHEET = PRINT_LAYOUT.page.height;

/** Counts the sheets that parts take, printed one under another. */
export function sheetCount(parts: ReadonlyArray<SheetPart>): number {
  let full = 0;
  let used = 0;
  let margin = 0;
  for (const { blocks, repeated = 0, above = 0, below = 0 } of parts) {
    margin = used === 0 ? 0 : Math.max(margin, above);
    let top = 0;
    for (const block of blocks) {
      if (used > 0 && used + margin + block > SHEET) {
        full += 1;
        used = top;
        margin = 0;
      }
      used += margin + block;
      while (used > SHEET) {
        full += 1;
        used -= SHEET;
      }
      margin = 0;
      top = repeated;
    }
    margin = below;
  }
  return full + 1;
}
