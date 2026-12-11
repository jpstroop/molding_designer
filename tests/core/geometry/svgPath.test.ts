import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createElements } from "../../../src/core/element";
import { ELEMENT_TYPES } from "../../../src/core/elementType";
import { buildProfile } from "../../../src/core/geometry/build";
import type { Arc } from "../../../src/core/geometry/primitives";
import { arc } from "../../../src/core/geometry/primitives";
import { line } from "../../../src/core/geometry/primitives";
import type { Frame } from "../../../src/core/geometry/svgPath";
import { lineTo } from "../../../src/core/geometry/svgPath";
import { pathCommands } from "../../../src/core/geometry/svgPath";
import { pathData } from "../../../src/core/geometry/svgPath";
import { polylineData } from "../../../src/core/geometry/svgPath";
import { runData } from "../../../src/core/geometry/svgPath";
import { toScreen } from "../../../src/core/geometry/svgPath";
import { nth } from "../../support/queries";
import { TYPE_INFO } from "../../../src/core/elementType";

const F: Frame = { scale: 100, ox: 10, oy: 200 };

function round(p: readonly [number, number]): readonly [number, number] {
  return [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10];
}

/** Where SVG draws the middle of each arc command in `d` (no rotation, small arcs only). */
function svgMidpoints(d: string): ReadonlyArray<readonly [number, number]> {
  const nums = d.slice(1).split(/[ A]+/).map(Number);
  let x1 = nth(nums, 0);
  let y1 = nth(nums, 1);
  const out: Array<readonly [number, number]> = [];
  for (let i = 2; i + 6 < nums.length + 1; i += 7) {
    const rx = nth(nums, i);
    const ry = nth(nums, i + 1);
    const sweep = nth(nums, i + 4);
    const x2 = nth(nums, i + 5);
    const y2 = nth(nums, i + 6);
    const dx = (x1 - x2) / 2;
    const dy = (y1 - y2) / 2;
    const k =
      Math.sqrt(
        Math.max(
          0,
          (rx * rx * ry * ry - rx * rx * dy * dy - ry * ry * dx * dx) /
            (rx * rx * dy * dy + ry * ry * dx * dx),
        ),
      ) * (sweep === 1 ? 1 : -1);
    const cx = (k * rx * dy) / ry + (x1 + x2) / 2;
    const cy = (-k * ry * dx) / rx + (y1 + y2) / 2;
    const a1 = Math.atan2((y1 - cy) / ry, (x1 - cx) / rx);
    let turn = Math.atan2((y2 - cy) / ry, (x2 - cx) / rx) - a1;
    if (sweep === 1 && turn < 0) turn += 2 * Math.PI;
    if (sweep === 0 && turn > 0) turn -= 2 * Math.PI;
    out.push(round([cx + rx * Math.cos(a1 + turn / 2), cy + ry * Math.sin(a1 + turn / 2)]));
    x1 = x2;
    y1 = y2;
  }
  return out;
}

/** The true middles of an arc's pieces as the drawing splits them, on screen. */
function trueMidpoints(p: Arc): ReadonlyArray<readonly [number, number]> {
  const at = (t: number): readonly [number, number] =>
    round(toScreen(F, [p.cx + p.rx * Math.cos(t), p.cy + p.ry * Math.sin(t)]));
  if (Math.abs(p.t1 - p.t0) <= Math.PI / 2) return [at((p.t0 + p.t1) / 2)];
  const mid = (p.t0 + p.t1) / 2;
  return [at((p.t0 + mid) / 2), at((mid + p.t1) / 2)];
}

describe("toScreen", () => {
  it("scales, offsets and flips y", () => {
    expect(toScreen(F, [1, 0.5])).toEqual([110, 150]);
  });
});

describe("runData", () => {
  it("starts at the run's own start, and is empty for an empty run", () => {
    expect(runData(F, [line([1, 0], [1, 1])])).toBe("M110.00 200.00 L110.00 100.00");
    expect(runData(F, [])).toBe("");
  });
});

describe("pathData", () => {
  it("draws lines", () => {
    expect(pathData(F, [line([0, 0], [1, 0])], [0, 0])).toBe("M10.00 200.00 L110.00 200.00");
    expect(lineTo(F, [0, 1])).toBe("L10.00 100.00");
    expect(
      polylineData(F, [
        [0, 0],
        [0, 1],
      ]),
    ).toBe("M10.00 200.00 L10.00 100.00");
  });

  it("draws a clockwise quarter arc with sweep 1 and a counterclockwise one with 0", () => {
    expect(pathCommands(F, [arc(1, 0, 1, 1, Math.PI, Math.PI / 2)])).toBe(
      "A100.00 100.00 0 0 1 110.00 100.00",
    );
    expect(pathCommands(F, [arc(0, 1, 1, 0.5, -Math.PI / 2, 0)])).toBe(
      "A100.00 50.00 0 0 0 110.00 100.00",
    );
  });

  it("splits an arc longer than a quarter turn so a half circle is never ambiguous", () => {
    const d = pathCommands(F, [arc(0.5, 0, 0.5, 0.5, Math.PI, 0)]);
    expect(d).toBe("A50.00 50.00 0 0 1 60.00 150.00 A50.00 50.00 0 0 1 110.00 200.00");
  });

  it("bends every element's arcs the way the geometry does", () => {
    for (const type of ELEMENT_TYPES) {
      for (const mod of [undefined, ...TYPE_INFO[type].modifiers]) {
        const prims = buildProfile(createElements([{ type, mod }])).segments[0] ?? [];
        for (const p of prims) {
          if (p.kind !== "arc") continue;
          const d = runData(F, [p]);
          expect(svgMidpoints(d), `${type} ${mod}`).toEqual(trueMidpoints(p));
        }
      }
    }
  });
});
