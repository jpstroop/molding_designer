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
import { labelledView } from "../../../src/ui/drawing/drawingLabels";
import type { Marked } from "../../../src/ui/drawing/drawnElements";
import { drawnElements } from "../../../src/ui/drawing/drawnElements";
import { handleKnobs } from "../../../src/ui/drawing/Handles";
import { textBox } from "../../../src/ui/drawing/labelLayout";
import type { LabelMeasure } from "../../../src/ui/drawing/labelMetric";
import { estimateLabel } from "../../../src/ui/drawing/labelMetric";
import type { PixelBox } from "../../../src/ui/drawing/spans";
import { boxAround } from "../../../src/ui/drawing/spans";
import { screenBox } from "../../../src/ui/drawing/spans";
import type { Viewport } from "../../../src/ui/drawing/viewport";
import { SCREEN_LAYOUT } from "../../../src/ui/drawing/screenLayout";
import { ZOOM } from "../../../src/ui/drawing/viewport";
import { viewport } from "../../../src/ui/drawing/viewport";
import { describeProfile } from "../../../src/ui/state/profileDescription";
import { START } from "../../../src/ui/state/sample";
import { SIXTEENTH } from "../../../src/core/units";

const L = SCREEN_LAYOUT;
const NONE: Marked = { selected: undefined, lifted: undefined, carried: undefined };

function drawing(
  left: ReadonlyArray<ProfileElement>,
  selected: number | undefined,
  right: RightSide = ONE_SIDED,
  ppi: number = ZOOM.initial,
  coarse = false,
): LabelledDrawing {
  const profile = { left, right };
  const { board, cutSpots } = describeProfile(profile);
  const frame = viewport(board, ppi, coarse).frame;
  const drawn = drawnElements(profile, frame);
  const selection = drawn.find((x) => x.editable && x.e.id === selected);
  const held =
    selection === undefined
      ? undefined
      : { selection, box: screenBox(frame, selection.span, L.boxPad) };
  const knobs =
    held === undefined
      ? []
      : handleKnobs(
          {
            e: held.selection.e,
            down: true,
            box: held.box,
            stepped: held.selection.side !== "center",
          },
          coarse,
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
    held,
    knobs,
    cuts,
    measure: estimateLabel,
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
    originLabelBox(originMark(d.board, d.frame), d.measure),
  ];
}

function allApart(d: LabelledDrawing, labels: DrawingLabels): boolean {
  const boxes = labels.elements.map((p) => p.box);
  const chord =
    labels.chord === undefined
      ? []
      : [textBox(labels.chord.text, L.chordLabelSize, labels.chord.at, "start", d.measure)];
  const texts = [...boxes, ...chord];
  return texts.every(
    (a, i) => texts.every((b, j) => i === j || apart(a, b)) && marksOf(d).every((m) => apart(a, m)),
  );
}

const FQQF = createElements(profileFromCode("FQQF"));
const WIDER = 1.3;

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

  it("keeps them apart and measures them as the measure gives them, in a wider, taller font", () => {
    const measure: LabelMeasure = (text, size) => {
      const { width, ascent } = estimateLabel(text, size);
      return { width: width * WIDER, ascent: ascent * WIDER };
    };
    for (const d of [drawing(FQQF, 2), drawing(FQQF, 3, ONE_SIDED, ZOOM.min)]) {
      const wide = { ...d, measure };
      const labels = drawingLabels(wide);
      expect(allApart(wide, labels)).toBe(true);
      for (const [k, { box, size }] of labels.elements.entries()) {
        const label = d.drawn[k]?.label ?? "";
        expect(box.x1 - box.x0).toBeCloseTo(estimateLabel(label, size).width * WIDER);
        expect(box.y1 - box.y0).toBeCloseTo(size * (WIDER + L.labelDescentEm));
      }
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

  it("leaves the unselected labels of wide elements, and the chord with room, where they were", () => {
    for (const selected of [undefined, 1, 2, 3]) {
      const d = drawing(START, selected);
      const labels = drawingLabels(d);
      const unselected = (_: unknown, k: number): boolean => d.drawn[k]?.e.id !== selected;
      expect(labels.elements.filter(unselected).map((p) => p.at)).toEqual(
        d.drawn.filter(unselected).map((x) => {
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
    const d = drawing(createElements(profileFromCode("FRF")), 2);
    const [first] = drawingLabels(d).elements;
    const [x] = d.drawn;
    if (x === undefined) throw new Error("FRF has no first element.");
    const [ax, ay] = toScreen(d.frame, [x.span.mid, x.span.top]);
    expect(x.label).toBe("1 F");
    expect(first?.at).toEqual([ax, ay - L.elementLabelLift]);
    expect(first?.lead).toBeUndefined();
  });

  it("sits the selected element's label a clear gap above its box and handles", () => {
    const [fillet, ...rest] = profileFromCode("FR");
    if (fillet === undefined) throw new Error("FR has no fillet.");
    const fr = createElements([{ ...fillet, step: -2 * SIXTEENTH }, ...rest]);
    const cases = [fr, START, FQQF, createElements(profileFromCode("FQVQF"))];
    for (const left of cases) {
      for (const ppi of [ZOOM.min, ZOOM.initial, ZOOM.max]) {
        for (const coarse of [false, true]) {
          for (const [k, { e }] of drawing(
            left,
            undefined,
            ONE_SIDED,
            ppi,
            coarse,
          ).drawn.entries()) {
            const d = drawing(left, e.id, ONE_SIDED, ppi, coarse);
            const label = drawingLabels(d).elements[k];
            if (label === undefined || d.held === undefined) throw new Error("No selected label.");
            const under = [d.held.box, ...d.knobs.map((n) => boxAround(n.at, n.size / 2))];
            const g = L.selectedLabelGap - 1e-9;
            const { box } = label;
            expect(under.every((m) => box.y1 + g <= m.y0)).toBe(true);
            expect(allApart(d, drawingLabels(d))).toBe(true);
          }
        }
      }
    }
  });

  it("leaves the labels beside the selected one where they were, in a row with it or not", () => {
    const frf = createElements(profileFromCode("FRF"));
    for (const d of [
      drawing(frf, 2, ONE_SIDED, ZOOM.min),
      drawing(frf, 1),
      drawing(FQQF, 2),
      drawing(FQQF, 3, ONE_SIDED, ZOOM.min),
      drawing(START, 2),
    ]) {
      const k = d.drawn.findIndex((x) => x === d.held?.selection);
      const unselected = (_: unknown, n: number): boolean => n !== k;
      const was = drawingLabels({ ...d, held: undefined }).elements.filter(unselected);
      expect(drawingLabels(d).elements.filter(unselected)).toEqual(was);
    }
  });

  it("sits the selected label just the gap above the fillet's box and handles where it has room", () => {
    const [fillet, ...rest] = profileFromCode("FR");
    if (fillet === undefined) throw new Error("FR has no fillet.");
    const d = drawing(createElements([{ ...fillet, step: -2 * SIXTEENTH }, ...rest]), 1);
    const [label] = drawingLabels(d).elements;
    const top = Math.min(
      d.held?.box.y0 ?? 0,
      ...d.knobs.map((n) => boxAround(n.at, n.size / 2).y0),
    );
    expect(label?.lead).toBeUndefined();
    expect(label?.box.y1).toBeCloseTo(top - L.selectedLabelGap);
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

function viewOf(d: LabelledDrawing, ppi: number): Viewport {
  const view = viewport(d.board, ppi, false);
  expect(view.frame).toEqual(d.frame);
  return view;
}

function inside(box: PixelBox, view: Viewport): boolean {
  return (
    box.x0 >= 0 &&
    box.x1 <= view.width &&
    box.y0 >= -view.above &&
    box.y1 <= view.height - view.above
  );
}

describe("labelledView", () => {
  it("makes room for every label at the least scale", () => {
    const cases = [
      drawing(createElements(profileFromCode("FQVQF")), 1, ONE_SIDED, ZOOM.min),
      drawing(createElements(profileFromCode("FQQQQQQQQF")), undefined, ONE_SIDED, ZOOM.min),
    ];
    for (const d of cases) {
      const view = viewOf(d, ZOOM.min);
      const labels = drawingLabels(d);
      expect(labels.elements.every((p) => inside(p.box, view))).toBe(false);
      const room = labelledView(view, labels);
      expect(labels.elements.every((p) => inside(p.box, room))).toBe(true);
      expect(allApart(d, labels)).toBe(true);
      expect(room.frame).toBe(view.frame);
      expect(room.height - room.above).toBe(view.height);
    }
  });

  it("grows the view above by the least whole pixels the labels need, and across", () => {
    const d = drawing(createElements(profileFromCode("FQVQF")), 1, ONE_SIDED, ZOOM.min);
    const view = viewOf(d, ZOOM.min);
    const labels = drawingLabels(d);
    const top = Math.min(...labels.elements.map((p) => p.box.y0));
    const room = labelledView(view, labels);
    expect(room.above).toBe(Math.ceil(-top));
    expect(room.width).toBe(view.width);
    const wide = drawing(
      createElements(profileFromCode("FQQQQQQQQF")),
      undefined,
      ONE_SIDED,
      ZOOM.min,
    );
    const across = labelledView(viewOf(wide, ZOOM.min), drawingLabels(wide));
    const right = Math.max(...drawingLabels(wide).elements.map((p) => p.box.x1));
    expect(across.width).toBe(Math.ceil(right));
    expect(labelledView(across, drawingLabels(wide))).toEqual(across);
  });

  it("leaves the view as it is when every label fits", () => {
    for (const d of [drawing(START, 2), drawing(FQQF, 2), drawing(FQQF, undefined)]) {
      const view = viewOf(d, ZOOM.initial);
      expect(labelledView(view, drawingLabels(d))).toEqual(view);
    }
  });
});
