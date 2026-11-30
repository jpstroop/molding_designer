import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { arc } from "../../../src/core/geometry/primitives";
import { line } from "../../../src/core/geometry/primitives";
import type { Frame } from "../../../src/core/geometry/svgPath";
import { lineTo } from "../../../src/core/geometry/svgPath";
import { pathCommands } from "../../../src/core/geometry/svgPath";
import { pathData } from "../../../src/core/geometry/svgPath";
import { polylineData } from "../../../src/core/geometry/svgPath";
import { runData } from "../../../src/core/geometry/svgPath";
import { toScreen } from "../../../src/core/geometry/svgPath";

const F: Frame = { scale: 100, ox: 10, oy: 200 };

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

  it("draws a clockwise (convex) quarter arc with sweep 0 and a counterclockwise one with 1", () => {
    expect(pathCommands(F, [arc(1, 0, 1, 1, Math.PI, Math.PI / 2)])).toBe(
      "A100.00 100.00 0 0 0 110.00 100.00",
    );
    expect(pathCommands(F, [arc(0, 1, 1, 0.5, -Math.PI / 2, 0)])).toBe(
      "A100.00 50.00 0 0 1 110.00 100.00",
    );
  });

  it("splits an arc longer than a quarter turn so a half circle is never ambiguous", () => {
    const d = pathCommands(F, [arc(0.5, 0, 0.5, 0.5, Math.PI, 0)]);
    expect(d).toBe("A50.00 50.00 0 0 0 60.00 150.00 A50.00 50.00 0 0 0 110.00 200.00");
  });
});
