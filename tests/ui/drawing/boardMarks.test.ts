import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createElements } from "../../../src/core/element";
import { buildBoard } from "../../../src/core/geometry/board";
import { toScreen } from "../../../src/core/geometry/svgPath";
import { NO_CENTER } from "../../../src/core/sides";
import { frac } from "../../../src/core/units";
import { ORIGIN_TEXT } from "../../../src/ui/drawing/boardMarks";
import { chordMark } from "../../../src/ui/drawing/boardMarks";
import { originLabelBox } from "../../../src/ui/drawing/boardMarks";
import { originMark } from "../../../src/ui/drawing/boardMarks";
import { textBox } from "../../../src/ui/drawing/labelLayout";
import { estimateLabel } from "../../../src/ui/drawing/labelMetric";
import { SCREEN_LAYOUT } from "../../../src/ui/drawing/screenLayout";
import { viewport } from "../../../src/ui/drawing/viewport";
import { START } from "../../../src/ui/state/sample";

const L = SCREEN_LAYOUT;

describe("chordMark", () => {
  it("runs a one-sided board's chord from the start to the end, labelled below and right", () => {
    const b = buildBoard(START, undefined, NO_CENTER);
    const f = viewport(b, 100, false).frame;
    const chord = chordMark(b, f);
    const from = toScreen(f, b.left.start);
    const to = toScreen(f, [b.left.endX, b.left.endY]);
    expect(chord).toEqual({
      from,
      to,
      text: `chord ${frac(b.left.chord)}`,
      at: [(from[0] + to[0]) / 2 + L.chordLabelDx, (from[1] + to[1]) / 2 + L.chordLabelDy],
    });
  });

  it("has none on a two-sided board, nor for a chord too short to see", () => {
    const two = buildBoard(START, START, NO_CENTER);
    expect(chordMark(two, viewport(two, 100, false).frame)).toBeUndefined();
    const tiny = buildBoard(createElements([{ type: "fillet", w: 0.03125 }]), undefined, NO_CENTER);
    expect(chordMark(tiny, viewport(tiny, 100, false).frame)).toBeUndefined();
  });
});

describe("originMark", () => {
  it("marks where the board edge meets the face, its label up and left", () => {
    const b = buildBoard(START, undefined, NO_CENTER);
    const f = viewport(b, 100, false).frame;
    const [x, y] = toScreen(f, [b.left.start[0], b.endY]);
    const origin = originMark(b, f);
    const gap = L.originLabelGap;
    expect(origin).toEqual({ at: [x, y], label: [x - gap, y - gap] });
    expect(originLabelBox(origin, estimateLabel)).toEqual(
      textBox(ORIGIN_TEXT, L.originLabelSize, [x - gap, y - gap], "end", estimateLabel),
    );
    expect(originLabelBox(origin, estimateLabel).x1).toBeCloseTo(x - gap);
  });
});
