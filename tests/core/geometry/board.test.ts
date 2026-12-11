import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ProfileElement } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import { NO_CENTER } from "../../../src/core/sides";
import { patchCenter } from "../../../src/core/sides";
import { boardOutline } from "../../../src/core/geometry/board";
import { buildBoard } from "../../../src/core/geometry/board";
import { buildProfile } from "../../../src/core/geometry/build";
import { endPoint } from "../../../src/core/geometry/primitives";
import { startPoint } from "../../../src/core/geometry/primitives";

const LEFT_ELS = createElements([
  { type: "fillet", w: 0.25 },
  { type: "ovolo", w: 0.5, h: 0.5 },
]);
const LEFT = buildProfile(LEFT_ELS);
const SHALLOW_ELS = createElements([{ type: "cove", w: 0.25, h: 0.25 }]);
const SHALLOW = buildProfile(SHALLOW_ELS);
const FLAT = (w: number): ProfileElement => patchCenter(NO_CENTER, { w });

describe("buildBoard", () => {
  it("is the left profile alone when there is no right side", () => {
    const b = buildBoard(LEFT_ELS, undefined, FLAT(1));
    expect(b).toEqual({
      left: LEFT,
      right: undefined,
      center: [],
      width: LEFT.width,
      depth: LEFT.depth,
      rise: 0,
      endY: LEFT.endY,
    });
    expect(boardOutline(b)).toBeUndefined();
  });

  it("mirrors a copy of the left side across a center fillet, edge to edge", () => {
    const b = buildBoard(LEFT_ELS, LEFT_ELS, FLAT(0.5));
    expect(b.width).toBeCloseTo(0.75 + 0.5 + 0.75);
    expect(b.right?.endX).toBeCloseTo(0.75 + 0.5);
    expect(b.right?.start[0]).toBeCloseTo(2);
    expect(b.right?.start[1]).toBeCloseTo(LEFT.start[1]);
    expect(b.depth).toBeCloseTo(LEFT.depth);
    const first = b.right?.segments[1]?.[0];
    expect(first === undefined ? undefined : startPoint(first)[0]).toBeCloseTo(2);
  });

  it("lines up a shallower right side's face with the left one's", () => {
    const b = buildBoard(LEFT_ELS, SHALLOW_ELS, FLAT(0));
    expect(b.right?.endY).toBeCloseTo(LEFT.endY);
    expect(b.depth).toBeCloseTo(LEFT.depth);
    expect(b.right?.start[1]).toBeCloseTo(LEFT.endY - SHALLOW.depth);
  });

  it("outlines the board from the left edge to the right one", () => {
    const b = buildBoard(LEFT_ELS, LEFT_ELS, FLAT(0.5));
    const outline = boardOutline(b) ?? [];
    const first = outline[0];
    const last = outline[outline.length - 1];
    const start = first === undefined ? [9, 9] : startPoint(first);
    expect(start[0]).toBeCloseTo(LEFT.start[0]);
    expect(start[1]).toBeCloseTo(LEFT.start[1]);
    const end = last === undefined ? [0, 0] : endPoint(last);
    expect(end[0]).toBeCloseTo(2);
    expect(end[1]).toBeCloseTo(LEFT.start[1]);
  });

  it("sets a center element between the sides' inner ends, which have no face wall", () => {
    const side = createElements([{ type: "bead", w: 0.25, h: 0.125 }]);
    const flute = patchCenter(NO_CENTER, { type: "flute" });
    const b = buildBoard(side, side, flute);
    expect(b.left.walls).toEqual([]);
    expect(b.left.endY).toBeCloseTo(0);
    expect(b.center).toHaveLength(1);
    const c = b.center[0];
    const [sx, sy] = c === undefined ? [9, 9] : startPoint(c);
    expect(sx).toBeCloseTo(0.25);
    expect(sy).toBeCloseTo(0);
    expect(c === undefined ? 9 : endPoint(c)[0]).toBeCloseTo(0.25 + flute.w);
    expect(b.width).toBeCloseTo(0.5 + flute.w);
    expect(b.rise).toBeCloseTo(0.125);
    expect(b.depth).toBeCloseTo(flute.h);
    expect(boardOutline(b)).toHaveLength(3);
  });

  it("measures an astragal on the center line across both its fillets", () => {
    const side = createElements([{ type: "fillet", w: 0.25, step: -0.0625 }]);
    const a = patchCenter(NO_CENTER, { type: "astragal" });
    const b = buildBoard(side, side, a);
    expect(b.left.walls.map((w) => w.y2 - w.y1)).toEqual([0.0625]);
    expect(b.width).toBeCloseTo(0.5 + a.w + 2 * a.h);
    expect(b.right?.endX).toBeCloseTo(0.25 + a.w + 2 * a.h);
  });

  it("puts the sides back to back with a center fillet of no width", () => {
    const b = buildBoard(LEFT_ELS, LEFT_ELS, NO_CENTER);
    expect(b.center).toEqual([]);
    expect(b.right?.endX).toBeCloseTo(b.left.endX);
  });
});
