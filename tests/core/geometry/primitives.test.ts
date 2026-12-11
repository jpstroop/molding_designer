import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { arc } from "../../../src/core/geometry/primitives";
import { arcPoint } from "../../../src/core/geometry/primitives";
import { bounds } from "../../../src/core/geometry/primitives";
import { boundsDiagonal } from "../../../src/core/geometry/primitives";
import { startInfo } from "../../../src/core/geometry/primitives";
import { endInfo } from "../../../src/core/geometry/primitives";
import { endPoint } from "../../../src/core/geometry/primitives";
import { flipY } from "../../../src/core/geometry/primitives";
import { reflectX } from "../../../src/core/geometry/primitives";
import { reversed } from "../../../src/core/geometry/primitives";
import { line } from "../../../src/core/geometry/primitives";
import { mirrorRun } from "../../../src/core/geometry/primitives";
import { lastOf } from "../../../src/core/geometry/primitives";
import { mapRun } from "../../../src/core/geometry/primitives";
import { runEndingWith } from "../../../src/core/geometry/primitives";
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
    expect(startInfo(ovolo).phi).toBeCloseTo(PI / 2);
    expect(endInfo(ovolo).phi).toBeCloseTo(0);
    expect(endInfo(ovolo).convex).toBe(true);
    const cove = arc(0, 1, 1, 1, -PI / 2, 0);
    expect(startInfo(cove).phi).toBeCloseTo(0);
    expect(endInfo(cove).phi).toBeCloseTo(PI / 2);
    expect(endInfo(cove).convex).toBe(false);
    expect(endInfo(line([0, 0], [1, 1]))).toEqual({
      phi: PI / 4,
      curved: false,
      convex: false,
    });
  });

  it("reflects in a vertical line and reverses, keeping the shape", () => {
    expect(reflectX(line([0, 0], [1, 2]), 4)).toEqual(line([4, 0], [3, 2]));
    const quarter = arc(0, 0, 1, 1, PI, PI / 2);
    const mirrored = reflectX(quarter, 2);
    expect(startPoint(mirrored)[0]).toBeCloseTo(3);
    expect(endPoint(mirrored)[0]).toBeCloseTo(2);
    expect(endPoint(mirrored)[1]).toBeCloseTo(1);
    expect(reversed(line([0, 0], [1, 2]))).toEqual(line([1, 2], [0, 0]));
    expect(startPoint(reversed(quarter))).toEqual(endPoint(quarter));
  });

  it("translates and flips lines and arcs", () => {
    expect(translate(line([0, 0], [1, 0]), 1, 2)).toEqual(line([1, 2], [2, 2]));
    expect(endPoint(translate(arc(0, 0, 1, 1, 0, PI / 2), 1, 1))[1]).toBeCloseTo(2);
    expect(flipY(line([0, 1], [1, 2]))).toEqual(line([0, -1], [1, -2]));
    expect(endPoint(flipY(arc(0, 1, 1, 1, -PI / 2, 0)))[1]).toBeCloseTo(-1);
  });

  it("mirrors a run to face the other way", () => {
    const m = mirrorRun([line([0, 0], [1, 0]), arc(1, 1, 1, 1, -PI / 2, 0)]);
    expect(startPoint(m[0])[0]).toBeCloseTo(0);
    expect(startPoint(m[0])[1]).toBeCloseTo(0);
    const end = endPoint(lastOf(m));
    expect(end[0]).toBeCloseTo(2);
    expect(end[1]).toBeCloseTo(-1);
    expect(m).toEqual([arc(1, 0, 1, 1, PI, PI + PI / 2), line([1, -1], [2, -1])]);
  });

  it("finds the point at a parameter on an arc", () => {
    const [x, y] = arcPoint(arc(1, 2, 3, 4, PI / 2, 0), 0);
    expect([x, y]).toEqual([4, 2]);
    expect(arcPoint(arc(1, 2, 3, 4, 0, PI), PI / 2)[1]).toBeCloseTo(6);
  });

  it("finds exact bounds, including arc extremes", () => {
    const b = bounds([arc(0, 0, 1, 1, PI, 0)], [[5, -1]]);
    expect(b.maxY).toBeCloseTo(1);
    expect(b.maxX).toBe(5);
    expect(b.minY).toBe(-1);
    expect(boundsDiagonal([arc(0, 0, 1, 1, 0, PI)])).toBeCloseTo(Math.hypot(2, 1));
  });
});

describe("runs", () => {
  const a = line([0, 0], [1, 0]);
  const b = line([1, 0], [1, 1]);

  it("finds a run's last primitive", () => {
    expect(lastOf([a])).toBe(a);
    expect(lastOf([a, b])).toBe(b);
  });

  it("ends a run with a primitive, after any before it", () => {
    expect(runEndingWith([], b)).toEqual([b]);
    expect(runEndingWith([a], b)).toEqual([a, b]);
  });

  it("maps every primitive of a run", () => {
    expect(mapRun([a, b], (p) => translate(p, 1, 0))).toEqual([
      translate(a, 1, 0),
      translate(b, 1, 0),
    ]);
  });
});
