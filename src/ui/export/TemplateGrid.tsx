import type { JSX } from "react";
import type { Frame } from "../../core/geometry/svgPath";
import { polylineData } from "../../core/geometry/svgPath";
import type { GridMark } from "../drawing/grid";
import type { GridWeights } from "../drawing/grid";
import { LINES_PER_INCH } from "../drawing/grid";
import { gridLabels } from "../drawing/gridLabels";
import { PRINT_LAYOUT } from "./printLayout";
import { printRound } from "./printLayout";

const P = PRINT_LAYOUT;

/** A template grid line's weight, as its class: every 1⁄16″, every 1⁄4″ or every inch. */
export type TemplateGridWeight = "t-g16" | "t-g4" | "t-gin";

/** The weight of the grid line `sixteenths` of an inch from the origin. */
function gridWeight(sixteenths: number): TemplateGridWeight {
  if (sixteenths % LINES_PER_INCH === 0) return "t-gin";
  return sixteenths % 4 === 0 ? "t-g4" : "t-g16";
}

/** How the template grid weighs its lines, lightest first. */
export const TEMPLATE_GRID_WEIGHTS: GridWeights<TemplateGridWeight> = {
  of: gridWeight,
  rank: { "t-g16": 0, "t-g4": 1, "t-gin": 2 },
};

/** The grid's lines, heavier every 1⁄4″ and every inch, lightest first. */
export function TemplateGrid({
  f,
  marks,
}: {
  readonly f: Frame;
  readonly marks: ReadonlyArray<GridMark<TemplateGridWeight>>;
}): JSX.Element {
  return (
    <g className="t-grid">
      {marks.map((m) => {
        const d = polylineData(f, [m.from, m.to]);
        return <path key={d} className={m.weight} d={d} />;
      })}
    </g>
  );
}

/**
 * The grid's labels, as on screen but with none left of the board edge, placed by `X` and `Y` and,
 * on a mirrored figure, moved across by `M` and anchored to stay readable.
 */
export function TemplateGridLabels({
  marks,
  X,
  Y,
  M,
  mirrored,
}: {
  readonly marks: ReadonlyArray<GridMark<TemplateGridWeight>>;
  readonly X: (x: number) => number;
  readonly Y: (y: number) => number;
  readonly M: (x: number) => number;
  readonly mirrored: boolean;
}): JSX.Element {
  const labels = gridLabels(marks).filter((l) => l.axis === "y" || l.at >= 0);
  return (
    <>
      {labels.map(({ axis, from: [x, y], text }) => {
        const side = axis === "y";
        return (
          <text
            key={`${axis} ${text}`}
            className="t-glab"
            x={M(printRound(side ? X(x) - P.gridGap : X(x)))}
            y={printRound(Y(y) + (side ? P.gridFont / 3 : P.gridGap + P.gridFont))}
            fontSize={P.gridFont}
            textAnchor={!side ? "middle" : mirrored ? "start" : "end"}
          >
            {text}
          </text>
        );
      })}
    </>
  );
}
