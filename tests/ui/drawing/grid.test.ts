import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { GridWeights } from "../../../src/ui/drawing/grid";
import { grid } from "../../../src/ui/drawing/grid";

type Weight = "light" | "heavy";

const WEIGHTS: GridWeights<Weight> = {
  of: (n) => (n % 4 === 0 ? "heavy" : "light"),
  rank: { light: 0, heavy: 1 },
};

describe("grid", () => {
  const marks = grid([0.5, 0.25], { x0: 0.5, x1: 0.75, y0: 0.125, y1: 0.25 }, WEIGHTS);

  it("draws a line every sixteenth from the origin across the extent, lightest first", () => {
    expect(marks.map((m) => `${m.axis} ${m.at} ${m.weight}`)).toEqual([
      "x 1 light",
      "x 2 light",
      "x 3 light",
      "y -2 light",
      "y -1 light",
      "x 0 heavy",
      "x 4 heavy",
      "y 0 heavy",
    ]);
  });

  it("runs each line across the whole extent", () => {
    const up = marks.find((m) => m.axis === "x" && m.at === 4);
    expect(up).toMatchObject({ from: [0.75, 0.125], to: [0.75, 0.25] });
    const across = marks.find((m) => m.axis === "y" && m.at === -2);
    expect(across).toMatchObject({ from: [0.5, 0.125], to: [0.75, 0.125] });
    expect(marks.filter((m) => m.axis === "y").map((m) => m.from[1])).toEqual([
      0.125, 0.1875, 0.25,
    ]);
  });

  it("keeps a line at the extent's edge that rounding puts just outside it", () => {
    const top = 0.1 + 0.25;
    expect((top - 0.1) * 16).toBeLessThan(4);
    const edge = grid([0, 0.1], { x0: 0, x1: 0, y0: 0.1, y1: top }, WEIGHTS);
    expect(edge.filter((m) => m.axis === "y").map((m) => `${m.at}`)).toEqual([
      "1",
      "2",
      "3",
      "0",
      "4",
    ]);
  });
});
