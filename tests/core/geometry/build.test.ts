import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ProfileElementInput } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import { buildProfile } from "../../../src/core/geometry/build";
import { moveWall } from "../../../src/core/geometry/build";
import { bounds } from "../../../src/core/geometry/primitives";
import { endPoint } from "../../../src/core/geometry/primitives";
import { startPoint } from "../../../src/core/geometry/primitives";
import { lastOf } from "../../../src/core/geometry/primitives";
import { nth } from "../../support/queries";

function build(inputs: ReadonlyArray<ProfileElementInput>): ReturnType<typeof buildProfile> {
  return buildProfile(createElements(inputs));
}

describe("buildProfile", () => {
  it("builds an empty profile", () => {
    const b = build([]);
    expect(b.width).toBe(0);
    expect(b.depth).toBe(0);
    expect(b.walls).toEqual([]);
    expect(b.path).toEqual([]);
  });

  it("walks from the board edge inward and applies steps", () => {
    const b = build([
      { type: "fillet", w: 0.25 },
      { type: "fillet", w: 0.25, step: 0.125 },
    ]);
    expect(b.walls).toEqual([
      { k: 1, face: false, x: 0.25, y1: 0.125, y2: 0 },
      { k: 0, face: true, x: 0.5, y1: 0, y2: 0.125 },
    ]);
    expect(b.width).toBe(0.5);
    expect(b.depth).toBe(0.125);
    expect(b.faceGap).toBeCloseTo(0.125);
  });

  it("joins every element to the next after its step", () => {
    const elements = createElements([
      { type: "cove" },
      { type: "bead", step: -0.125 },
      { type: "ovolo", step: 0.0625 },
    ]);
    const b = buildProfile(elements);
    for (let k = 1; k < elements.length; k++) {
      const end = endPoint(lastOf(nth(b.segments, k)));
      const start = startPoint(nth(b.segments, k - 1)[0]);
      expect(end[0]).toBeCloseTo(start[0], 9);
      expect(end[1] - (elements[k]?.step ?? 0)).toBeCloseTo(start[1], 9);
    }
  });

  it("puts the lowest point at y = 0 and the board edge at x = 0", () => {
    const b = build([{ type: "flute" }, { type: "fillet" }]);
    const box = bounds(b.path);
    expect(box.minY).toBeCloseTo(0, 12);
    expect(b.start[0]).toBeCloseTo(0, 12);
  });

  it("sinks the innermost element below the face and ignores a raise", () => {
    const sunk = build([{ type: "fillet", step: -0.25 }]);
    expect(sunk.faceGap).toBe(0);
    expect(sunk.endY).toBeCloseTo(0.25);
    expect(sunk.walls).toEqual([{ k: 0, face: true, x: 0.125, y1: 0, y2: 0.25 }]);
    expect(sunk.raisedInner).toBe(false);
    const raised = build([{ type: "fillet", step: 0.25 }]);
    expect(raised.raisedInner).toBe(true);
    expect(raised.faceGap).toBe(0);
  });

  it("measures the chord from the edge to the face", () => {
    const b = build([{ type: "bevel", w: 0.3, h: 0.4 }]);
    expect(b.chord).toBeCloseTo(0.5);
    expect(b.chordAngleDeg).toBeCloseTo((Math.atan2(0.4, 0.3) * 180) / Math.PI);
  });

  it("carries a quirk on the arc beside it, but not across a step", () => {
    const joined = build([{ type: "quirk" }, { type: "bead", w: 0.25, h: 0.0625 }]);
    expect(joined.segments[0]?.[0]?.kind).toBe("arc");
    const stepped = build([{ type: "quirk" }, { type: "bead", w: 0.25, h: 0.0625, step: 0.0625 }]);
    expect(stepped.segments[0]?.[0]?.kind).toBe("line");
  });

  it("shifts an undercut at the board edge to keep x ≥ 0", () => {
    const b = build([{ type: "fillet" }, { type: "flute", w: 0.25, h: 0.25, step: 0 }]);
    expect(bounds(b.path).minX).toBeCloseTo(0, 12);
    const wide = build([{ type: "bead", w: 0.25, h: 0.5 }]);
    expect(bounds(wide.path).minX).toBeCloseTo(0, 12);
    expect(wide.start[0]).toBeGreaterThan(0);
  });
});

describe("buildProfile, open", () => {
  it("ends where a raised innermost step puts the center, with a wall down to it", () => {
    const elements = createElements([{ type: "fillet", w: 0.25, step: 0.25 }]);
    const p = buildProfile(elements, { open: true });
    expect(p.raisedInner).toBe(false);
    expect(p.endY).toBeCloseTo(p.start[1] - 0.25);
    expect(p.walls).toEqual([{ k: 0, face: true, x: 0.25, y1: p.start[1], y2: p.endY }]);
    expect(buildProfile(elements).raisedInner).toBe(true);
  });
});

describe("moveWall", () => {
  it("stands a wall at a new x, raised by an offset, keeping what it belongs to", () => {
    const w = { k: 2, face: false, x: 1, y1: 0.5, y2: 0.25 };
    expect(moveWall(w, 3, 0.125)).toEqual({ k: 2, face: false, x: 3, y1: 0.625, y2: 0.375 });
  });
});
