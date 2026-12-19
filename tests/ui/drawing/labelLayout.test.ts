import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Point } from "../../../src/core/geometry/primitives";
import type { LabelPlace } from "../../../src/ui/drawing/labelLayout";
import type { LabelWant } from "../../../src/ui/drawing/labelLayout";
import { clashes } from "../../../src/ui/drawing/labelLayout";
import { clearPlace } from "../../../src/ui/drawing/labelLayout";
import { spreadLabels } from "../../../src/ui/drawing/labelLayout";
import { textBox } from "../../../src/ui/drawing/labelLayout";
import type { PixelBox } from "../../../src/ui/drawing/spans";
import { SCREEN_LAYOUT } from "../../../src/ui/drawing/viewport";

const L = SCREEN_LAYOUT;

function want(x: number, top = 100, text = "1 F", size = 12): LabelWant {
  return { text, size, at: [x, top - L.elementLabelLift], anchor: [x, top] };
}

function apart(a: PixelBox, b: PixelBox): boolean {
  const g = L.labelGap - 1e-9;
  return a.x1 + g <= b.x0 || b.x1 + g <= a.x0 || a.y1 + g <= b.y0 || b.y1 + g <= a.y0;
}

function noneClash(places: ReadonlyArray<LabelPlace>): boolean {
  return places.every((p, i) => places.every((q, j) => i === j || apart(p.box, q.box)));
}

describe("textBox", () => {
  it("estimates a label's box from its text and size, aligned by its anchor", () => {
    const ems = L.labelCharEms;
    const w = (ems["1"] + ems[" "] + ems.F) * 10;
    const below = 10 * L.labelDescentEm;
    const box = textBox("1 F", 10, [50, 40], "start");
    expect(box).toEqual({ x0: 50, y0: 30, x1: box.x1, y1: 40 + below });
    expect(box.x1).toBeCloseTo(50 + w);
    expect(textBox("1 F", 10, [50, 40], "middle").x0).toBeCloseTo(50 - w / 2);
    expect(textBox("1 F", 10, [50, 40], "end").x1).toBeCloseTo(50);
  });

  it("counts a character the labels don't use as the widest", () => {
    const box = textBox("1W", 10, [0, 0], "start");
    expect(box.x1).toBeCloseTo((L.labelCharEms["1"] + L.labelOtherCharEm) * 10);
  });
});

describe("clashes", () => {
  const box: PixelBox = { x0: 0, y0: 0, x1: 10, y1: 10 };

  it("finds a mark nearer than the least gap, and none further off", () => {
    const g = L.labelGap;
    expect(clashes(box, [{ x0: 10 + g - 0.5, y0: 0, x1: 20, y1: 10 }])).toBe(true);
    expect(clashes(box, [{ x0: 10 + g, y0: 0, x1: 20, y1: 10 }])).toBe(false);
    expect(clashes(box, [{ x0: 0, y0: 10 + g, x1: 10, y1: 20 }])).toBe(false);
    expect(clashes(box, [{ x0: -20, y0: -20, x1: -g, y1: -g }])).toBe(false);
    expect(clashes(box, [])).toBe(false);
  });
});

describe("spreadLabels", () => {
  it("leaves labels with room where they want to be, with no leader lines", () => {
    const wants = [want(100), want(160), want(220, 80)];
    const places = spreadLabels(wants, [], []);
    expect(places.map((p) => p.at)).toEqual(wants.map((w) => w.at));
    expect(places.every((p) => p.lead === undefined)).toBe(true);
  });

  it("lays crowded labels side by side a row up, in order across, with leader lines", () => {
    const wants = [want(106), want(100), want(112), want(300)];
    const places = spreadLabels(wants, [], []);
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
    const places = spreadLabels([want(100, 100), want(104, 90)], [], []);
    expect(places.map((p) => p.at[1])).toEqual([65, 65]);
  });

  it("gathers a crowd that spreads into another label", () => {
    const wants = [want(100), want(103), want(106), want(130, 85)];
    const places = spreadLabels(wants, [], []);
    expect(noneClash(places)).toBe(true);
    expect(places.every((p) => p.lead !== undefined)).toBe(true);
  });

  it("moves a label up a row at a time until it clears a mark", () => {
    const mark: PixelBox = { x0: 95, y0: 70, x1: 105, y1: 95 };
    const [place] = spreadLabels([want(100)], [mark], []);
    expect(place?.at).toEqual([100, 90 - 2 * L.labelRowStep]);
    expect(place && clashes(place.box, [mark])).toBe(false);
    expect(place?.lead?.x2).toBe(100);
  });

  it("stops moving a label at the most moves when nothing is clear", () => {
    const wall: PixelBox = { x0: 0, y0: -1000, x1: 200, y1: 1000 };
    const [place] = spreadLabels([want(100)], [wall], []);
    expect(place?.at).toEqual([100, 90 - L.labelMaxMoves * L.labelRowStep]);
  });

  it("keeps labels clear of texts as of marks", () => {
    const text: PixelBox = { x0: 95, y0: 70, x1: 105, y1: 95 };
    const [place] = spreadLabels([want(100)], [], [text]);
    expect(place?.at[1]).toBe(90 - 2 * L.labelRowStep);
    expect(place && clashes(place.box, [text])).toBe(false);
  });

  it("moves crowded labels right a step at a time until their leader lines clear a text", () => {
    const wants = [want(100), want(104)];
    const centered = spreadLabels(wants, [], []);
    const text: PixelBox = { x0: 70, y0: 84, x1: 96, y1: 92 };
    const places = spreadLabels(wants, [], [text]);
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
      .filter(([x, y]) => clashes({ x0: x, y0: y, x1: x, y1: y }, [text]));
    expect(near).toEqual([]);
  });

  it("stops moving crowded labels right at the most moves when no leader line can clear", () => {
    const wants = [want(100), want(104)];
    const centered = spreadLabels(wants, [], []);
    const bar: PixelBox = { x0: 0, y0: 85, x1: 1000, y1: 90 };
    const places = spreadLabels(wants, [], [bar]);
    expect((places[0]?.at[0] ?? 0) - (centered[0]?.at[0] ?? 0)).toBeCloseTo(
      L.labelMaxMoves * L.labelShiftStep,
    );
  });

  it("keeps a long run of narrow labels apart", () => {
    const wants = Array.from({ length: 30 }, (_, k) => want(100 + 3 * k, 100 - (k % 3) * 4));
    const places = spreadLabels(wants, [], []);
    expect(places).toHaveLength(30);
    expect(noneClash(places)).toBe(true);
  });

  it("places nothing for no labels", () => {
    expect(spreadLabels([], [], [])).toEqual([]);
  });
});

describe("clearPlace", () => {
  const at: Point = [10, 50];

  it("keeps a label with room where it is", () => {
    expect(clearPlace("chord 1″", 11, at, "start", [])).toEqual(at);
  });

  it("moves a label down a row at a time until it clears the marks", () => {
    const marks: ReadonlyArray<PixelBox> = [{ x0: 0, y0: 40, x1: 100, y1: 60 }];
    const moved = clearPlace("chord 1″", 11, at, "start", marks);
    expect(moved).toEqual([10, 50 + 2 * L.labelRowStep]);
    expect(clashes(textBox("chord 1″", 11, moved, "start"), marks)).toBe(false);
  });

  it("leaves a label where it was when no place is clear", () => {
    const wall: ReadonlyArray<PixelBox> = [{ x0: 0, y0: 0, x1: 100, y1: 1000 }];
    expect(clearPlace("chord 1″", 11, at, "start", wall)).toEqual(at);
  });
});
