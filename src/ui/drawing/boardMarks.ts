import { CONFIG } from "../../core/config";
import type { BoardLayout } from "../../core/geometry/board";
import type { Point } from "../../core/geometry/primitives";
import type { Frame } from "../../core/geometry/svgPath";
import { toScreen } from "../../core/geometry/svgPath";
import { frac } from "../../core/units";
import type { LabelMeasure } from "./labelMetric";
import type { PixelBox } from "./spans";
import { textBox } from "./labelLayout";
import { SCREEN_LAYOUT } from "./screenLayout";

/** The chord on screen, from the profile's start to its end, and its label's text and place. */
export interface ChordMark {
  readonly from: Point;
  readonly to: Point;
  readonly text: string;
  /** Where the label starts, on its baseline. */
  readonly at: Point;
}

/**
 * The chord of a one-sided board in `f`, its label below and right of its midpoint, or undefined
 * for a two-sided board or a chord too short to see.
 */
export function chordMark(board: BoardLayout, f: Frame): ChordMark | undefined {
  const { left, right } = board;
  if (right !== undefined || left.chord <= CONFIG.minChord) return undefined;
  const from = toScreen(f, left.start);
  const to = toScreen(f, [left.endX, left.endY]);
  return {
    from,
    to,
    text: `chord ${frac(left.chord)}`,
    at: [
      (from[0] + to[0]) / 2 + SCREEN_LAYOUT.chordLabelDx,
      (from[1] + to[1]) / 2 + SCREEN_LAYOUT.chordLabelDy,
    ],
  };
}

/** The 0,0 mark on screen, where the board edge meets the face, and where its label ends. */
export interface OriginMark {
  readonly at: Point;
  readonly label: Point;
}

/** The text of the 0,0 mark's label. */
export const ORIGIN_TEXT = "0,0";

/** The 0,0 mark of `board` in `f`, its label up and left of it. */
export function originMark(board: BoardLayout, f: Frame): OriginMark {
  const at = toScreen(f, [board.left.start[0], board.endY]);
  const gap = SCREEN_LAYOUT.originLabelGap;
  return { at, label: [at[0] - gap, at[1] - gap] };
}

/** The box of the 0,0 mark's label, as `measure` gives its size. */
export function originLabelBox(origin: OriginMark, measure: LabelMeasure): PixelBox {
  return textBox(ORIGIN_TEXT, SCREEN_LAYOUT.originLabelSize, origin.label, "end", measure);
}
