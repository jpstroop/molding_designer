import { render } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Frame } from "../../../src/core/geometry/svgPath";
import { grid } from "../../../src/ui/drawing/grid";
import { PRINT_LAYOUT } from "../../../src/ui/export/printLayout";
import { printRound } from "../../../src/ui/export/printLayout";
import { TEMPLATE_GRID_WEIGHTS } from "../../../src/ui/export/TemplateGrid";
import { TemplateGrid } from "../../../src/ui/export/TemplateGrid";
import { TemplateGridLabels } from "../../../src/ui/export/TemplateGrid";

const FRAME: Frame = { scale: 1, ox: 0, oy: 1 };
const MARKS = grid([0, 0], { x0: -0.5, x1: 1, y0: -0.5, y1: 0.25 }, TEMPLATE_GRID_WEIGHTS);

describe("TEMPLATE_GRID_WEIGHTS", () => {
  it("weighs lines every inch, every 1⁄4″ and every 1⁄16″", () => {
    expect([16, -32, 4, -8, 1, 3].map(TEMPLATE_GRID_WEIGHTS.of)).toEqual([
      "t-gin",
      "t-gin",
      "t-g4",
      "t-g4",
      "t-g16",
      "t-g16",
    ]);
  });
});

describe("TemplateGrid", () => {
  it("draws a path for each mark, classed by its weight", () => {
    const { container } = render(
      <svg>
        <TemplateGrid f={FRAME} marks={MARKS} />
      </svg>,
    );
    const paths = [...container.querySelectorAll(".t-grid path")];
    expect(paths).toHaveLength(MARKS.length);
    expect(paths.map((p) => p.getAttribute("class"))).toEqual(MARKS.map((m) => m.weight));
  });
});

describe("TemplateGridLabels", () => {
  const X = (x: number): number => x;
  const Y = (y: number): number => 1 - y;

  it("labels every 1⁄2″ across from the board edge, none left of it, and down from the face", () => {
    const { container } = render(
      <svg>
        <TemplateGridLabels marks={MARKS} X={X} Y={Y} M={X} mirrored={false} />
      </svg>,
    );
    const labels = [...container.querySelectorAll(".t-glab")];
    expect(labels.map((l) => l.textContent)).toEqual(["0″", "1⁄2″", "1″", "0″", "1⁄2″"]);
    expect(labels.map((l) => l.getAttribute("text-anchor"))).toEqual([
      "middle",
      "middle",
      "middle",
      "end",
      "end",
    ]);
  });

  it("sets the labels under the grid and beside it", () => {
    const { container } = render(
      <svg>
        <TemplateGridLabels marks={MARKS} X={X} Y={Y} M={X} mirrored={false} />
      </svg>,
    );
    const { gridFont, gridGap } = PRINT_LAYOUT;
    const labels = [...container.querySelectorAll(".t-glab")];
    const at = labels.map((l) => [Number(l.getAttribute("x")), Number(l.getAttribute("y"))]);
    expect(at[2]).toEqual([1, printRound(1.5 + gridGap + gridFont)]);
    expect(at[4]).toEqual([printRound(-0.5 - gridGap), printRound(1.5 + gridFont / 3)]);
  });

  it("moves the labels across and anchors the side ones at their start when mirrored", () => {
    const { container } = render(
      <svg>
        <TemplateGridLabels marks={MARKS} X={X} Y={Y} M={(x) => 2 - x} mirrored />
      </svg>,
    );
    const labels = [...container.querySelectorAll(".t-glab")];
    expect(labels[2]?.getAttribute("x")).toBe("1");
    expect(labels[0]?.getAttribute("x")).toBe("2");
    expect(labels.at(-1)?.getAttribute("text-anchor")).toBe("start");
  });
});
