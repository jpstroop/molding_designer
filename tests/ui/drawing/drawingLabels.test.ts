import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ProfileElement } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import type { Point } from "../../../src/core/geometry/primitives";
import { toScreen } from "../../../src/core/geometry/svgPath";
import { profileFromCode } from "../../../src/core/naming/fromCode";
import type { RightSide } from "../../../src/core/sides";
import { ONE_SIDED } from "../../../src/core/sides";
import { chordMark } from "../../../src/ui/drawing/boardMarks";
import { originLabelBox } from "../../../src/ui/drawing/boardMarks";
import { originMark } from "../../../src/ui/drawing/boardMarks";
import type { DrawingLabels } from "../../../src/ui/drawing/drawingLabels";
import type { LabelledDrawing } from "../../../src/ui/drawing/drawingLabels";
import { drawingLabels } from "../../../src/ui/drawing/drawingLabels";
import type { Marked } from "../../../src/ui/drawing/drawnElements";
import { drawnElements } from "../../../src/ui/drawing/drawnElements";
import { handleKnobs } from "../../../src/ui/drawing/Handles";
import { textBox } from "../../../src/ui/drawing/labelLayout";
import type { PixelBox } from "../../../src/ui/drawing/spans";
import { boxAround } from "../../../src/ui/drawing/spans";
import { screenBox } from "../../../src/ui/drawing/spans";
import { SCREEN_LAYOUT } from "../../../src/ui/drawing/viewport";
import { ZOOM } from "../../../src/ui/drawing/viewport";
import { viewport } from "../../../src/ui/drawing/viewport";
import { describeProfile } from "../../../src/ui/state/profileDescription";
import { START } from "../../../src/ui/state/sample";

const L = SCREEN_LAYOUT;
const NONE: Marked = { selected: undefined, lifted: undefined, carried: undefined };

function drawing(
  left: ReadonlyArray<ProfileElement>,
  selected: number | undefined,
  right: RightSide = ONE_SIDED,
  ppi: number = ZOOM.initial,
): LabelledDrawing {
  const profile = { left, right };
  const { board, cutSpots } = describeProfile(profile);
  const frame = viewport(board, ppi, false).frame;
  const drawn = drawnElements(profile, frame);
  const held = drawn.find((x) => x.editable && x.e.id === selected);
  const knobs =
    held === undefined
      ? []
      : handleKnobs(
          { e: held.e, down: true, box: screenBox(frame, held.span, L.boxPad), stepped: true },
          false,
        );
  const cuts = cutSpots
    .filter((s) => s.level === "cannotCut")
    .map((s): Point => toScreen(frame, s.at));
  return {
    drawn,
    marked: { ...NONE, selected },
    board,
    frame,
    empty: left.length === 0,
    knobs,
    cuts,
  };
}

function apart(a: PixelBox, b: PixelBox): boolean {
  const g = L.labelGap - 1e-9;
  return a.x1 + g <= b.x0 || b.x1 + g <= a.x0 || a.y1 + g <= b.y0 || b.y1 + g <= a.y0;
}

function marksOf(d: LabelledDrawing): ReadonlyArray<PixelBox> {
  return [
    ...d.knobs.map((k) => boxAround(k.at, k.size / 2)),
    ...d.cuts.map((p) => boxAround(p, L.cutSpotRadius)),
    originLabelBox(originMark(d.board, d.frame)),
  ];
}

function allApart(d: LabelledDrawing, labels: DrawingLabels): boolean {
  const boxes = labels.elements.map((p) => p.box);
  const chord =
    labels.chord === undefined
      ? []
      : [textBox(labels.chord.text, L.chordLabelSize, labels.chord.at, "start")];
  const texts = [...boxes, ...chord];
  return texts.every(
    (a, i) => texts.every((b, j) => i === j || apart(a, b)) && marksOf(d).every((m) => apart(a, m)),
  );
}

const FQQF = createElements(profileFromCode("FQQF"));

describe("drawingLabels", () => {
  it("keeps the labels of narrow elements apart, and clear of the handles and rings", () => {
    const d = drawing(FQQF, 2);
    expect(d.cuts).not.toHaveLength(0);
    const labels = drawingLabels(d);
    expect(labels.elements).toHaveLength(4);
    expect(labels.chord).toBeDefined();
    expect(allApart(d, labels)).toBe(true);
    const xs = labels.elements.map((p) => p.at[0]);
    expect([...xs].sort((a, b) => b - a)).toEqual(xs);
    expect(labels.elements.every((p) => p.lead !== undefined)).toBe(true);
  });

  it("keeps them apart with nothing selected, at the least scale, and on a mirrored side", () => {
    for (const d of [
      drawing(FQQF, undefined),
      drawing(FQQF, 3, ONE_SIDED, ZOOM.min),
      drawing(FQQF, 2, { ...ONE_SIDED, mirror: true }),
    ]) {
      expect(allApart(d, drawingLabels(d))).toBe(true);
    }
  });

  it("draws the selected element's larger label", () => {
    const d = drawing(START, 2);
    const [, selected, plain] = drawingLabels(d).elements;
    const h = (b: PixelBox | undefined): number => (b === undefined ? 0 : b.y1 - b.y0);
    expect(h(selected?.box)).toBeCloseTo(L.markedLabelSize * (1 + L.labelDescentEm));
    expect(h(plain?.box)).toBeCloseTo(L.elementLabelSize * (1 + L.labelDescentEm));
    expect([selected?.size, plain?.size]).toEqual([L.markedLabelSize, L.elementLabelSize]);
  });

  it("leaves the labels of wide elements, and the chord with room, where they always were", () => {
    for (const selected of [undefined, 1, 2, 3]) {
      const d = drawing(START, selected);
      const labels = drawingLabels(d);
      expect(labels.elements.map((p) => p.at)).toEqual(
        d.drawn.map((x) => {
          const [ax, ay] = toScreen(d.frame, [x.span.mid, x.span.top]);
          return [ax, ay - L.elementLabelLift];
        }),
      );
      expect(labels.elements.every((p) => p.lead === undefined)).toBe(true);
      expect(allApart(d, labels)).toBe(true);
    }
    const plain = drawing(START, undefined);
    expect(drawingLabels(plain).chord).toEqual(chordMark(plain.board, plain.frame));
  });

  it("leaves a label with room beside the selected element's handles where it was", () => {
    const d = drawing(createElements(profileFromCode("FRF")), 1);
    const [first] = drawingLabels(d).elements;
    const [x] = d.drawn;
    if (x === undefined) throw new Error("FRF has no first element.");
    const [ax, ay] = toScreen(d.frame, [x.span.mid, x.span.top]);
    expect(x.label).toBe("1 F");
    expect(first?.at).toEqual([ax, ay - L.elementLabelLift]);
    expect(first?.lead).toBeUndefined();
  });

  it("moves the chord label down, clear of the selected element's handles", () => {
    const d = drawing(START, 2);
    const chord = drawingLabels(d).chord;
    const at = chordMark(d.board, d.frame)?.at ?? [0, 0];
    expect(chord?.at).toEqual([at[0], at[1] + L.labelRowStep]);
  });

  it("has no chord with no elements, nor on a two-sided board", () => {
    expect(drawingLabels(drawing([], undefined))).toEqual({ elements: [], chord: undefined });
    const two = drawing(START, undefined, { ...ONE_SIDED, elements: START });
    expect(drawingLabels(two).chord).toBeUndefined();
    expect(drawingLabels(two).elements).toHaveLength(6);
  });
});
