import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { toScreen } from "../../../src/core/geometry/svgPath";
import { fittingScale } from "../../../src/ui/drawing/viewport";
import { screenGrid } from "../../../src/ui/drawing/viewport";
import { inchesAt } from "../../../src/ui/drawing/viewport";
import { viewport } from "../../../src/ui/drawing/viewport";
import { SCREEN_LAYOUT } from "../../../src/ui/drawing/viewport";
import { ZOOM } from "../../../src/ui/drawing/viewport";

describe("viewport", () => {
  it("has a minimum size and room around a small profile, with no room above y = 0", () => {
    const v = viewport({ width: 1, depth: 0.25, endY: 0.25, rise: 0 }, 64, false);
    expect([v.xl, v.xr, v.yb, v.yt, v.above]).toEqual([-0.5, 2.5, -1, 0.5, 0]);
    expect(v.width).toBe(Math.round(30 + 3 * 64 + 8));
    expect(v.height).toBe(Math.round(1.5 * 64 + 6 + 30));
  });

  it("grows below the face, to the next quarter inch past a deep profile", () => {
    const v = viewport({ width: 2.1, depth: 1.3, endY: 1.3, rise: 0 }, 100, false);
    expect(v.xr).toBe(3);
    expect(v.yb).toBe(-2);
    expect(v.yt).toBe(0.5);
  });

  it("keeps the board face at the same height on screen whatever the depth", () => {
    for (const [depth, endY] of [
      [0.25, 0.25],
      [1.3, 1.3],
      [0.75, 0.5],
    ] as const) {
      const v = viewport({ width: 1, depth, endY, rise: 0 }, 100, false);
      expect(toScreen(v.frame, [0, endY])[1]).toBeCloseTo(0.5 * 100 + 6);
      expect(v.faceY).toBe(endY);
    }
  });

  it("makes room above the face for a two-sided board that stands higher", () => {
    expect(viewport({ width: 1, depth: 0.5, endY: 0.5, rise: 0.25 }, 100, false).yt).toBe(0.5);
    expect(viewport({ width: 1, depth: 0.5, endY: 0.5, rise: 0.375 }, 100, false).yt).toBe(0.75);
  });

  it("leaves room above the drawing for touch knobs for a coarse pointer", () => {
    const profile = { width: 1, depth: 0.5, endY: 0.5, rise: 0.125 };
    const fine = viewport(profile, ZOOM.min, false);
    const coarse = viewport(profile, ZOOM.min, true);
    const room = SCREEN_LAYOUT.boxPad + SCREEN_LAYOUT.touchKnobGap + SCREEN_LAYOUT.touchKnobSize;
    expect(coarse.frame.oy - fine.frame.oy).toBe(room);
    expect(coarse.height - fine.height).toBe(room);
    expect(coarse.frame.ox).toBe(fine.frame.ox);
    expect(coarse.width).toBe(fine.width);
  });

  it("maps pixels back to inches", () => {
    const v = viewport({ width: 1, depth: 0.5, endY: 0.5, rise: 0 }, 100, false);
    expect(inchesAt(v, v.frame.ox + 150)).toBeCloseTo(1.5);
  });
});

describe("screenGrid", () => {
  const v = viewport({ width: 1, depth: 0.25, endY: 0.25, rise: 0 }, 64, false);
  const g = screenGrid(v);

  it("draws a line every sixteenth, lightest first", () => {
    expect(g.lines).toHaveLength(3 * 16 + 1 + 1.5 * 16 + 1);
    expect(g.lines[0]?.weight).toBe("g16");
    expect(g.lines.at(-1)?.weight).toBe("gIn");
    const weights = new Set(g.lines.map((l) => l.weight));
    expect([...weights].sort()).toEqual(["g16", "g2", "g4", "g8", "gIn"]);
  });

  it("lines the grid up with the face", () => {
    const faceY = toScreen(v.frame, [0, v.faceY])[1];
    expect(g.lines.some((l) => l.weight === "gIn" && l.y1 === faceY && l.y2 === faceY)).toBe(true);
  });

  it("labels the edge distance across the bottom and the depth below the face down the side", () => {
    const x = g.labels.filter((l) => l.anchor === "middle").map((l) => l.text);
    expect(x).toEqual(["−1⁄2″", "0″", "1⁄2″", "1″", "1 1⁄2″", "2″", "2 1⁄2″"]);
    const y = g.labels.filter((l) => l.anchor === "end").map((l) => l.text);
    expect(y).toEqual(["1″", "1⁄2″", "0″"]);
  });
});

describe("fittingScale", () => {
  const ONE_INCH = { width: 1, depth: 0.5, endY: 0.5, rise: 0 };
  const at = (ppi: number, coarse = false): { readonly width: number; readonly height: number } =>
    viewport(ONE_INCH, ppi, coarse);

  it("is the largest step at which the drawing fits both ways", () => {
    expect(fittingScale(ONE_INCH, { width: 3000, height: at(304).height }, false)).toBe(304);
    expect(fittingScale(ONE_INCH, { width: 3000, height: at(304).height - 1 }, false)).toBe(288);
    expect(fittingScale(ONE_INCH, { width: at(256).width, height: 3000 }, false)).toBe(256);
    expect(fittingScale(ONE_INCH, { width: at(256).width - 1, height: 3000 }, false)).toBe(240);
  });

  it("goes no higher than the slider", () => {
    expect(fittingScale(ONE_INCH, { width: 9000, height: 9000 }, false)).toBe(ZOOM.max);
  });

  it("doesn't go below the scale a session starts at for want of height", () => {
    expect(fittingScale(ONE_INCH, { width: 3000, height: at(192).height - 1 }, false)).toBe(192);
    expect(fittingScale(ONE_INCH, { width: at(192).width, height: -50 }, false)).toBe(192);
  });

  it("goes below it to fit across, whatever the height", () => {
    for (const height of [0, 3000]) {
      expect(fittingScale(ONE_INCH, { width: at(192).width - 1, height }, false)).toBe(176);
      expect(fittingScale(ONE_INCH, { width: at(128).width, height }, false)).toBe(128);
      expect(fittingScale({ ...ONE_INCH, width: 2 }, at(128), false)).toBe(112);
    }
  });

  it("never goes below the slider's least scale", () => {
    expect(fittingScale(ONE_INCH, { width: 100, height: 3000 }, false)).toBe(ZOOM.min);
  });

  it("counts the room for touch knobs for a coarse pointer", () => {
    const room = { width: 3000, height: at(304).height };
    expect(fittingScale(ONE_INCH, room, true)).toBeLessThan(304);
    expect(fittingScale(ONE_INCH, { ...room, height: at(304, true).height }, true)).toBe(304);
  });
});

describe("ZOOM", () => {
  it("starts on a step of the scale slider, within its range", () => {
    expect(ZOOM.min).toBeLessThan(ZOOM.max);
    expect(ZOOM.initial).toBeGreaterThanOrEqual(ZOOM.min);
    expect(ZOOM.initial).toBeLessThanOrEqual(ZOOM.max);
    expect((ZOOM.initial - ZOOM.min) % ZOOM.step).toBe(0);
    expect((ZOOM.max - ZOOM.min) % ZOOM.step).toBe(0);
  });
});

describe("SCREEN_LAYOUT", () => {
  it("leaves the gutter room for the board edge and its labels", () => {
    const v = viewport({ width: 1, depth: 0.5, endY: 0, rise: 0 }, ZOOM.min, false);
    expect(v.frame.ox).toBe(SCREEN_LAYOUT.gutter + SCREEN_LAYOUT.leftOfEdge * ZOOM.min);
    expect(SCREEN_LAYOUT.yLabelInset).toBeLessThan(SCREEN_LAYOUT.gutter);
    expect(SCREEN_LAYOUT.xLabelDrop).toBeLessThan(SCREEN_LAYOUT.gutter);
  });
});
