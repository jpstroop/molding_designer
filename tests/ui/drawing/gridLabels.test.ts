import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { GridWeights } from "../../../src/ui/drawing/grid";
import { grid } from "../../../src/ui/drawing/grid";
import { gridLabels } from "../../../src/ui/drawing/gridLabels";

const WEIGHTS: GridWeights<"inch" | "other"> = {
  of: (n) => (n % 16 === 0 ? "inch" : "other"),
  rank: { other: 0, inch: 1 },
};

describe("gridLabels", () => {
  const extent = { x0: -0.625, x1: 1.625, y0: -1.375, y1: 0.875 };
  const labels = gridLabels(grid([0, 0.25], extent, WEIGHTS));

  it("labels every 1⁄2″ across from left to right, then down from the origin, none above it", () => {
    expect(labels.map((l) => `${l.axis} ${l.at} ${l.text}`)).toEqual([
      "x -8 −1⁄2″",
      "x 0 0″",
      "x 8 1⁄2″",
      "x 16 1″",
      "x 24 1 1⁄2″",
      "y 0 0″",
      "y -8 1⁄2″",
      "y -16 1″",
      "y -24 1 1⁄2″",
    ]);
  });

  it("starts each label at its line's start", () => {
    expect(labels.find((l) => l.text === "1″" && l.axis === "x")?.from).toEqual([1, -1.375]);
    expect(labels.find((l) => l.text === "1″" && l.axis === "y")?.from).toEqual([-0.625, -0.75]);
  });
});
