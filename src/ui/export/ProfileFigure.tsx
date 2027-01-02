import type { JSX } from "react";
import type { BoardLayout } from "../../core/geometry/board";
import type { Frame } from "../../core/geometry/svgPath";
import { runData } from "../../core/geometry/svgPath";
import { markedFrac32 } from "../../core/units";
import { ORIGIN_TEXT } from "../drawing/boardMarks";
import { boardPaths } from "../drawing/boardPaths";
import { grid } from "../drawing/grid";
import { boardEnd } from "./printLayout";
import { figureSize } from "./printLayout";
import { PRINT_LAYOUT } from "./printLayout";
import { printRound } from "./printLayout";
import { TEMPLATE_GRID_WEIGHTS } from "./TemplateGrid";
import { TemplateGrid } from "./TemplateGrid";
import { TemplateGridLabels } from "./TemplateGrid";

const P = PRINT_LAYOUT;

/** Gives the width of a full-size drawing's label on one line, in inches. */
export type LabelWidth = (text: string) => number;

/** The room right of the depth's dimension line for its label. */
const DEPTH_LABEL_ROOM = P.pad.right - P.dimGap - P.dimLabelGap - P.dimLabelRounding;

/** The depth's label on one line where it fits beside the drawing, else its word under its size. */
function depthLabel(
  size: string,
  word: string,
  labelWidth: LabelWidth | undefined,
): ReadonlyArray<string> {
  const label = `${size} ${word}`;
  const fits = labelWidth !== undefined && labelWidth(label) <= DEPTH_LABEL_ROOM;
  return fits ? [label] : [size, word];
}

/** Where a figure's dimensions sit, in the figure's coordinates. */
interface Dimensions {
  /** The board edge, and where the width's dimension line ends. */
  readonly x0: number;
  readonly right: number;
  /** The width's dimension line's height, and the depth's line's place across. */
  readonly y: number;
  readonly x: number;
  /** The depth's dimension line's ends. */
  readonly lowest: number;
  readonly highest: number;
  /** The overall width, in inches. */
  readonly width: number;
}

/** The width's dimension line under the board and the depth's beside it, each with end ticks. */
function DimensionLines({ d }: { readonly d: Dimensions }): JSX.Element {
  return (
    <>
      <line className="t-dim" x1={d.x0} x2={d.right} y1={d.y} y2={d.y} />
      <line className="t-dim" x1={d.x0} x2={d.x0} y1={d.y - P.dimTick} y2={d.y + P.dimTick} />
      <line className="t-dim" x1={d.right} x2={d.right} y1={d.y - P.dimTick} y2={d.y + P.dimTick} />
      <line className="t-dim" x1={d.x} x2={d.x} y1={d.lowest} y2={d.highest} />
      <line
        className="t-dim"
        x1={d.x - P.dimTick}
        x2={d.x + P.dimTick}
        y1={d.lowest}
        y2={d.lowest}
      />
      <line
        className="t-dim"
        x1={d.x - P.dimTick}
        x2={d.x + P.dimTick}
        y1={d.highest}
        y2={d.highest}
      />
    </>
  );
}

/** The 0,0 label and the overall width and depth, moved across by `M` on a mirrored figure. */
function FigureLabels({
  board,
  d,
  origin,
  M,
  mirrored,
  labelWidth,
}: {
  readonly board: BoardLayout;
  readonly d: Dimensions;
  readonly origin: readonly [number, number];
  readonly M: (x: number) => number;
  readonly mirrored: boolean;
  readonly labelWidth: LabelWidth | undefined;
}): JSX.Element {
  const twoSided = board.right !== undefined;
  const depthLines = depthLabel(
    markedFrac32(board.depth + board.rise),
    twoSided ? "deep" : "down",
    labelWidth,
  );
  const firstLine =
    (d.lowest + d.highest) / 2 + P.font / 3 - ((depthLines.length - 1) * P.dimLabelLine) / 2;
  return (
    <>
      <text
        className="t-origin-label"
        x={M(printRound(origin[0] - P.originLabelGap))}
        y={printRound(origin[1] - P.originLabelGap)}
        fontSize={P.font}
        textAnchor={mirrored ? "start" : "end"}
      >
        {ORIGIN_TEXT}
      </text>
      <text
        className="t-label"
        x={M((d.x0 + d.right) / 2)}
        y={d.y + P.dimLabelDrop}
        fontSize={P.font}
        textAnchor="middle"
      >
        {markedFrac32(d.width)} {twoSided ? "wide" : "on"}
      </text>
      {depthLines.map((line, k) => (
        <text
          key={line}
          className="t-label"
          x={M(d.x + P.dimLabelGap)}
          y={firstLine + k * P.dimLabelLine}
          fontSize={P.font}
          textAnchor={mirrored ? "end" : "start"}
        >
          {line}
        </text>
      ))}
    </>
  );
}

/** What a drawing is called: which end of the board it shows, and whether it is to scale. */
function figureLabel(mirrored: boolean, scale: number): string {
  if (scale < 1) return mirrored ? "Mirror image, not to scale" : "Profile, not to scale";
  return mirrored ? "Mirror image" : "Full-size profile";
}

/**
 * The board, at 1:1 unless `scale` shrinks it, with its edges, face and overall dimensions, and,
 * as on screen, the corner the cut removed with 0,0 marked where the board edge meets the face.
 * Mirrored, it reads as the board seen from the other end; the labels stay readable. The
 * dimensions give the true sizes at any scale, to the nearest thirty-second. A depth too long for
 * the room beside the drawing, as `labelWidth` measures it, goes on two lines.
 */
export function ProfileFigure({
  board,
  name,
  mirrored,
  scale,
  labelWidth,
}: {
  readonly board: BoardLayout;
  readonly name: string;
  readonly mirrored: boolean;
  readonly scale: number;
  readonly labelWidth: LabelWidth | undefined;
}): JSX.Element {
  const { left, right } = board;
  const x0 = left.start[0];
  const xEnd = boardEnd(board);
  const lowest = board.endY - board.depth;
  const highest = board.endY + board.rise;
  const base = lowest - P.below;
  const { width, height } = figureSize(board);
  const f: Frame = { scale: 1, ox: P.pad.left - x0, oy: P.pad.top + board.rise + board.endY };
  const X = (x: number): number => printRound(f.ox + x);
  const Y = (y: number): number => printRound(f.oy - y);
  const M = (x: number): number => (mirrored ? printRound(width - x) : x);
  const paths = boardPaths(board, f, base, xEnd);
  const marks = grid(
    [x0, board.endY],
    { x0: x0 - P.gridMargin, x1: xEnd, y0: base, y1: highest + P.gridMargin },
    TEMPLATE_GRID_WEIGHTS,
  );
  const dimRight = right === undefined ? left.endX : xEnd;
  const d: Dimensions = {
    x0: X(x0),
    right: X(dimRight),
    y: Y(base) + P.gridGap + P.gridFont + P.dimDrop,
    x: X(xEnd) + P.dimGap,
    lowest: Y(lowest),
    highest: Y(highest),
    width: dimRight - x0,
  };
  return (
    <svg
      className="template-profile"
      width={`${printRound(width * scale)}in`}
      height={`${printRound(height * scale)}in`}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`${figureLabel(mirrored, scale)}: ${name}`}
    >
      <g transform={mirrored ? `translate(${width} 0) scale(-1 1)` : undefined}>
        <path className="t-uncut" d={paths.uncut} />
        <path className="t-wood" d={paths.wood} />
        <TemplateGrid f={f} marks={marks} />
        {paths.face !== undefined && <path className="t-face" d={paths.face} />}
        <path className="t-profile" d={runData(f, left.path)} />
        {board.center.length > 0 && <path className="t-profile" d={runData(f, board.center)} />}
        {right !== undefined && <path className="t-profile" d={runData(f, right.path)} />}
        {paths.edges.map((e, k) => (
          <path key={k} className="t-edge" d={e} />
        ))}
        <circle className="t-origin" cx={X(x0)} cy={Y(board.endY)} r={P.originRadius} />
        <DimensionLines d={d} />
      </g>
      <TemplateGridLabels marks={marks} X={X} Y={Y} M={M} mirrored={mirrored} />
      <FigureLabels
        board={board}
        d={d}
        origin={[X(x0), Y(board.endY)]}
        M={M}
        mirrored={mirrored}
        labelWidth={labelWidth}
      />
    </svg>
  );
}
