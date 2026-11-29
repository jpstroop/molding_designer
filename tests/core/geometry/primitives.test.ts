import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { arc } from "../../../src/core/geometry/primitives";
import { backtrack } from "../../../src/core/geometry/primitives";
import { bounds } from "../../../src/core/geometry/primitives";
import { boundsDiagonal } from "../../../src/core/geometry/primitives";
import { endInfo } from "../../../src/core/geometry/primitives";
import { endPoint } from "../../../src/core/geometry/primitives";
import { flipY } from "../../../src/core/geometry/primitives";
import { line } from "../../../src/core/geometry/primitives";
import { mirrorRun } from "../../../src/core/geometry/primitives";
import { samplePath } from "../../../src/core/geometry/primitives";
import { startPoint } from "../../../src/core/geometry/primitives";
import { translate } from "../../../src/core/geometry/primitives";

const PI = Math.PI;

describe("primitives", () => {
  it("reports start and end points", () => {
    const a = arc(1, 0, 1, 2, PI, PI / 2);
    expect(startPoint(a)[0]).toBeCloseTo(0);
    expect(endPoint(a)[0]).toBeCloseTo(1);
    expect(endPoint(a)[1]).toBeCloseTo(2);
    expect(startPoint(line([0, 1], [2, 3]))).toEqual([0, 1]);
  });

  it("gives exact tangents and curvature sign", () => {
    const ovolo = arc(1, 0, 1, 1, PI, PI / 2);
    expect(endInfo(ovolo, false).phi).toBeCloseTo(PI / 2);
    expect(endInfo(ovolo, true).phi).toBeCloseTo(0);
    expect(endInfo(ovolo, true).convex).toBe(true);
    const cove = arc(0, 1, 1, 1, -PI / 2, 0);
    expect(endInfo(cove, false).phi).toBeCloseTo(0);
    expect(endInfo(cove, true).phi).toBeCloseTo(PI / 2);
    expect(endInfo(cove, true).convex).toBe(false);
    expect(endInfo(line([0, 0], [1, 1]), true)).toEqual({
      phi: PI / 4,
      curved: false,
      convex: false,
    });
  });

  it("translates and flips lines and arcs", () => {
    expect(translate(line([0, 0], [1, 0]), 1, 2)).toEqual(line([1, 2], [2, 2]));
    expect(endPoint(translate(arc(0, 0, 1, 1, 0, PI / 2), 1, 1))[1]).toBeCloseTo(2);
    expect(flipY(line([0, 1], [1, 2]))).toEqual(line([0, -1], [1, -2]));
    expect(endPoint(flipY(arc(0, 1, 1, 1, -PI / 2, 0)))[1]).toBeCloseTo(-1);
  });

  it("mirrors a run to face the other way", () => {
    const run = [line([0, 0], [1, 0]), arc(1, 1, 1, 1, -PI / 2, 0)];
    const m = mirrorRun(run);
    expect(startPoint(m[0] as (typeof m)[number])[0]).toBeCloseTo(0);
    expect(startPoint(m[0] as (typeof m)[number])[1]).toBeCloseTo(0);
    const end = endPoint(m[m.length - 1] as (typeof m)[number]);
    expect(end[0]).toBeCloseTo(2);
    expect(end[1]).toBeCloseTo(-1);
    expect(mirrorRun([])).toEqual([]);
  });

  it("finds exact bounds, including arc extremes", () => {
    const b = bounds([arc(0, 0, 1, 1, PI, 0)], [[5, -1]]);
    expect(b.maxY).toBeCloseTo(1);
    expect(b.maxX).toBe(5);
    expect(b.minY).toBe(-1);
    expect(boundsDiagonal([arc(0, 0, 1, 1, 0, PI)])).toBeCloseTo(Math.hypot(2, 1));
  });

  it("measures how far x runs backward", () => {
    expect(backtrack([arc(0, 0, 1, 1, PI, 0)])).toBe(0);
    expect(backtrack([arc(0, 0, 1, 1, 0.5 * PI, -0.75 * PI)])).toBeCloseTo(1 - Math.cos(0.75 * PI));
    expect(backtrack([line([1, 0], [0, 0])])).toBe(1);
  });

  it("samples a path from its start point", () => {
    const pts = samplePath([line([0, 0], [1, 0]), arc(1, 1, 1, 1, -PI / 2, 0)], [0, 0]);
    expect(pts[0]).toEqual([0, 0]);
    expect(pts[1]).toEqual([1, 0]);
    const last = pts[pts.length - 1] as readonly [number, number];
    expect(last[0]).toBeCloseTo(2);
    expect(last[1]).toBeCloseTo(1);
    expect(pts.length).toBeGreaterThan(20);
  });
});
