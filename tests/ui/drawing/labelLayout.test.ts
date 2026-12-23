import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Point } from "../../../src/core/geometry/primitives";
import type { LabelPlace } from "../../../src/ui/drawing/labelLayout";
import { estimateLabel } from "../../../src/ui/drawing/labelMetric";
import type { LabelWant } from "../../../src/ui/drawing/labelLayout";
import { clearPlace } from "../../../src/ui/drawing/labelLayout";
import { spreadLabels } from "../../../src/ui/drawing/labelLayout";
import { textBox } from "../../../src/ui/drawing/labelLayout";
import type { PixelBox } from "../../../src/ui/drawing/spans";
import { SCREEN_LAYOUT } from "../../../src/ui/drawing/screenLayout";

const L = SCREEN_LAYOUT;

function want(x: number, top = 100, text = "1 F", size = 12): LabelWant {
  return { text, size, at: [x, top - L.elementLabelLift], anchor: [x, top], floor: Infinity };
}

function apart(a: PixelBox, b: PixelBox): boolean {
  const g = L.labelGap - 1e-9;
  return a.x1 + g <= b.x0 || b.x1 + g <= a.x0 || a.y1 + g <= b.y0 || b.y1 + g <= a.y0;
}

function noneClash(places: ReadonlyArray<LabelPlace>): boolean {
  return places.every((p, i) => places.every((q, j) => i === j || apart(p.box, q.box)));
}

describe("textBox", () => {
  it("takes a label's box from its measure and size, aligned by its anchor", () => {
    const ems = L.labelCharEms;
    const w = (ems["1"] + ems[" "] + ems.F) * 10;
    const below = 10 * L.labelDescentEm;
    const box = textBox("1 F", 10, [50, 40], "start", estimateLabel);
    expect(box).toEqual({ x0: 50, y0: 30, x1: box.x1, y1: 40 + below });
    expect(box.x1).toBeCloseTo(50 + w);
    expect(textBox("1 F", 10, [50, 40], "middle", estimateLabel).x0).toBeCloseTo(50 - w / 2);
    expect(textBox("1 F", 10, [50, 40], "end", estimateLabel).x1).toBeCloseTo(50);
  });
});

describe("spreadLabels", () => {
  it("leaves labels with room where they want to be, with no leader lines", () => {
    const wants = [want(100), want(160), want(220, 80)];
    const places = spreadLabels(wants, [], [], estimateLabel);
    expect(places.map((p) => p.at)).toEqual(wants.map((w) => w.at));
    expect(places.every((p) => p.lead === undefined)).toBe(true);
  });

  it("lays crowded labels side by side a row up, in order across, with leader lines", () => {
    const wants = [want(106), want(100), want(112), want(300)];
    const places = spreadLabels(wants, [], [], estimateLabel);
    expect(noneClash(places)).toBe(true);
    const [a, b, c, far] = places;
    expect(far?.at).toEqual(wants[3]?.at);
    expect(far?.lead).toBeUndefined();
    const crowded = [b, a, c];
    expect(crowded.map((p) => p?.at[1])).toEqual([75, 75, 75]);
    const xs = crowded.map((p) => p?.at[0] ?? 0);
    expect([...xs].sort((m, n) => m - n)).toEqual(xs);
    expect((xs[0] ?? 0) + (xs[2] ?? 0)).toBeCloseTo(2 * 106);
    const boxes = crowded.map((p) => p?.box ?? { x0: 0, y0: 0, x1: 0, y1: 0 });
    expect(boxes.slice(1).map((q, i) => q.x0 - (boxes[i]?.x1 ?? 0))).toEqual([
      expect.closeTo(L.labelRowGap),
      expect.closeTo(L.labelRowGap),
    ]);
    expect(a?.lead).toEqual({
      x1: a?.at[0],
      y1: 75 + 12 * L.labelDescentEm + L.leadGap,
      x2: 106,
      y2: 100 - L.leadGap,
    });
  });

  it("lays a crowd out a row above the highest of its labels", () => {
    const places = spreadLabels([want(100, 100), want(104, 90)], [], [], estimateLabel);
    expect(places.map((p) => p.at[1])).toEqual([65, 65]);
  });

  it("raises a label with room to its floor, and never lowers one to it", () => {
    const raised = { ...want(100), floor: 80 };
    const lower = { ...want(300), floor: 95 };
    const places = spreadLabels([raised, lower], [], [], estimateLabel);
    expect(places.map((p) => p.at)).toEqual([
      [100, 80],
      [300, 90],
    ]);
    expect(places.every((p) => p.lead === undefined)).toBe(true);
  });

  it("keeps a crowd's row where it was unless a floor in it needs the row higher", () => {
    const low = spreadLabels([{ ...want(100), floor: 85 }, want(104)], [], [], estimateLabel);
    expect(low.map((p) => p.at[1])).toEqual([75, 75]);
    const high = spreadLabels(
      [{ ...want(100), floor: 60 }, want(104, 85.1)],
      [],
      [],
      estimateLabel,
    );
    expect(high.every((p) => p.lead !== undefined)).toBe(true);
    expect(high.map((p) => p.at[1])).toEqual([60, 60]);
    expect(noneClash(high)).toBe(true);
  });

  it("starts a crowd at the drawing's left edge when centered it would start left of it", () => {
    const places = spreadLabels([want(4), want(8), want(12)], [], [], estimateLabel);
    expect(noneClash(places)).toBe(true);
    expect(Math.min(...places.map((p) => p.box.x0))).toBeCloseTo(0);
    expect(places.every((p) => p.lead !== undefined)).toBe(true);
  });

  it("gathers a crowd that spreads into another label", () => {
    const wants = [want(100), want(103), want(106), want(130, 85)];
    const places = spreadLabels(wants, [], [], estimateLabel);
    expect(noneClash(places)).toBe(true);
    expect(places.every((p) => p.lead !== undefined)).toBe(true);
  });

  it("leaves a label the least gap from a mark, and moves one half a pixel nearer", () => {
    const label = want(100, 100, "1 F", 10);
    const below = label.at[1] + 10 * L.labelDescentEm + L.labelGap;
    const mark = (y0: number): PixelBox => ({ x0: 95, y0, x1: 105, y1: y0 + 10 });
    const right = (x0: number): PixelBox => ({ x0, y0: 80, x1: x0 + 10, y1: 90 });
    const edge = textBox(label.text, 10, label.at, "middle", estimateLabel).x1 + L.labelGap;
    expect(
      spreadLabels([label], [mark(below), right(edge)], [], estimateLabel)[0]?.lead,
    ).toBeUndefined();
    expect(spreadLabels([label], [mark(below - 0.5)], [], estimateLabel)[0]?.lead).toBeDefined();
    expect(spreadLabels([label], [right(edge - 0.5)], [], estimateLabel)[0]?.lead).toBeDefined();
  });

  it("moves a label up a row at a time until it clears a mark", () => {
    const mark: PixelBox = { x0: 95, y0: 70, x1: 105, y1: 95 };
    const [place] = spreadLabels([want(100)], [mark], [], estimateLabel);
    expect(place?.at).toEqual([100, 90 - 2 * L.labelRowStep]);
    expect(place && apart(place.box, mark)).toBe(true);
    expect(place?.lead?.x2).toBe(100);
  });

  it("stops moving a label at the most moves when nothing is clear", () => {
    const wall: PixelBox = { x0: 0, y0: -1000, x1: 200, y1: 1000 };
    const [place] = spreadLabels([want(100)], [wall], [], estimateLabel);
    expect(place?.at).toEqual([100, 90 - L.labelMaxMoves * L.labelRowStep]);
  });

  it("keeps labels clear of texts as of marks", () => {
    const text: PixelBox = { x0: 95, y0: 70, x1: 105, y1: 95 };
    const [place] = spreadLabels([want(100)], [], [text], estimateLabel);
    expect(place?.at[1]).toBe(90 - 2 * L.labelRowStep);
    expect(place && apart(place.box, text)).toBe(true);
  });

  it("moves crowded labels right a step at a time until their leader lines clear a text", () => {
    const wants = [want(100), want(104)];
    const centered = spreadLabels(wants, [], [], estimateLabel);
    const text: PixelBox = { x0: 70, y0: 84, x1: 96, y1: 92 };
    const places = spreadLabels(wants, [], [text], estimateLabel);
    const dx = (places[0]?.at[0] ?? 0) - (centered[0]?.at[0] ?? 0);
    expect(dx).toBeGreaterThan(0);
    expect(dx % L.labelShiftStep).toBeCloseTo(0);
    expect(places.map((p) => p.at[1])).toEqual(centered.map((p) => p.at[1]));
    const along = (t: number): ReadonlyArray<Point> =>
      places.flatMap((p) =>
        p.lead === undefined
          ? []
          : [[p.lead.x1 + (p.lead.x2 - p.lead.x1) * t, p.lead.y1 + (p.lead.y2 - p.lead.y1) * t]],
      );
    const steps = Array.from({ length: 101 }, (_, i) => i / 100);
    const near = steps
      .flatMap(along)
      .filter(([x, y]) => !apart({ x0: x, y0: y, x1: x, y1: y }, text));
    expect(near).toEqual([]);
  });

  it("stops moving crowded labels right at the most moves when no leader line can clear", () => {
    const wants = [want(100), want(104)];
    const centered = spreadLabels(wants, [], [], estimateLabel);
    const bar: PixelBox = { x0: 0, y0: 85, x1: 1000, y1: 90 };
    const places = spreadLabels(wants, [], [bar], estimateLabel);
    expect((places[0]?.at[0] ?? 0) - (centered[0]?.at[0] ?? 0)).toBeCloseTo(
      L.labelMaxMoves * L.labelShiftStep,
    );
  });

  it("keeps a long run of narrow labels apart", () => {
    const wants = Array.from({ length: 30 }, (_, k) => want(100 + 3 * k, 100 - (k % 3) * 4));
    const places = spreadLabels(wants, [], [], estimateLabel);
    expect(places).toHaveLength(30);
    expect(noneClash(places)).toBe(true);
  });

  it("places nothing for no labels", () => {
    expect(spreadLabels([], [], [], estimateLabel)).toEqual([]);
  });
});

describe("clearPlace", () => {
  const at: Point = [10, 50];

  it("keeps a label with room where it is", () => {
    expect(clearPlace("chord 1″", 11, at, "start", [], estimateLabel)).toEqual(at);
  });

  it("keeps a label the least gap from a mark, and moves one half a pixel nearer", () => {
    const y0 = at[1] + 10 * L.labelDescentEm + L.labelGap;
    const mark = (top: number): PixelBox => ({ x0: 0, y0: top, x1: 100, y1: top + 10 });
    expect(clearPlace("1 F", 10, at, "start", [mark(y0)], estimateLabel)).toEqual(at);
    expect(clearPlace("1 F", 10, at, "start", [mark(y0 - 0.5)], estimateLabel)).not.toEqual(at);
  });

  it("moves a label down a row at a time until it clears the marks", () => {
    const marks: ReadonlyArray<PixelBox> = [{ x0: 0, y0: 40, x1: 100, y1: 60 }];
    const moved = clearPlace("chord 1″", 11, at, "start", marks, estimateLabel);
    expect(moved).toEqual([10, 50 + 2 * L.labelRowStep]);
    expect(
      marks.every((m) => apart(textBox("chord 1″", 11, moved, "start", estimateLabel), m)),
    ).toBe(true);
  });

  it("leaves a label where it was when no place is clear", () => {
    const wall: ReadonlyArray<PixelBox> = [{ x0: 0, y0: 0, x1: 100, y1: 1000 }];
    expect(clearPlace("chord 1″", 11, at, "start", wall, estimateLabel)).toEqual(at);
  });
});
