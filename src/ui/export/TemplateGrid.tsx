import type { JSX } from "react";
import type { Frame } from "../../core/geometry/svgPath";
import { polylineData } from "../../core/geometry/svgPath";
import { frac } from "../../core/units";
import type { GridMark } from "../drawing/grid";
import type { GridWeights } from "../drawing/grid";
import { PRINT_LAYOUT } from "./printLayout";
import { printRound } from "./printLayout";

const P = PRINT_LAYOUT;

/** A template grid line's weight, as its class: every 1⁄16″, every 1⁄4″ or every inch. */
export type TemplateGridWeight = "t-g16" | "t-g4" | "t-gin";

/** The weight of the grid line `sixteenths` of an inch from the origin. */
function gridWeight(sixteenths: number): TemplateGridWeight {
  if (sixteenths % 16 === 0) return "t-gin";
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

/** One grid label: where it sits in the figure's coordinates, before any mirroring. */
interface GridLabel {
  readonly x: number;
  readonly y: number;
  readonly text: string;
  readonly side: boolean;
}

/**
 * Labels every 1⁄2″ on the grid, as on screen: the distance from the board edge under the grid,
 * and the depth below the face beside it.
 */
function gridLabels(
  marks: ReadonlyArray<GridMark<TemplateGridWeight>>,
  X: (x: number) => number,
  Y: (y: number) => number,
): ReadonlyArray<GridLabel> {
  const halves = marks.filter((m) => m.at % 8 === 0);
  const across = halves.filter((m) => m.axis === "x" && m.at >= 0).sort((a, b) => a.at - b.at);
  const down = halves.filter((m) => m.axis === "y" && m.at <= 0).sort((a, b) => b.at - a.at);
  return [
    ...across.map((m) => ({
      x: X(m.from[0]),
      y: Y(m.from[1]) + P.gridGap + P.gridFont,
      text: frac(m.at / 16),
      side: false,
    })),
    ...down.map((m) => ({
      x: X(m.from[0]) - P.gridGap,
      y: Y(m.from[1]) + P.gridFont / 3,
      text: frac(-m.at / 16),
      side: true,
    })),
  ];
}

/**
 * The grid's labels every 1⁄2″, placed by `X` and `Y` and, on a mirrored figure, moved across by
 * `M` and anchored to stay readable.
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
  return (
    <>
      {gridLabels(marks, X, Y).map((l) => (
        <text
          key={`${l.side ? "y" : "x"} ${l.text}`}
          className="t-glab"
          x={M(printRound(l.x))}
          y={printRound(l.y)}
          fontSize={P.gridFont}
          textAnchor={!l.side ? "middle" : mirrored ? "start" : "end"}
        >
          {l.text}
        </text>
      ))}
    </>
  );
}
