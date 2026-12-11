import type { JSX } from "react";
import type { Analysis } from "../../core/analysis";
import type { ProfileElement } from "../../core/element";
import type { BoardLayout } from "../../core/geometry/board";
import type { Frame } from "../../core/geometry/svgPath";
import { polylineData } from "../../core/geometry/svgPath";
import { runData } from "../../core/geometry/svgPath";
import { buildProfile } from "../../core/geometry/build";
import type { NamingResult } from "../../core/naming/whelan";
import { DEFAULT_NAMING_OPTIONS } from "../../core/naming/whelan";
import { nameProfile } from "../../core/naming/whelan";
import { centerSpecs } from "../../core/params";
import type { RightSide } from "../../core/sides";
import { hasCenter } from "../../core/sides";
import { frac } from "../../core/units";
import type { ProfileTitle } from "../../core/naming/title";
import { cardBrief } from "../sequence/cardBrief";
import { specsBrief } from "../sequence/cardBrief";
import { boardPaths } from "../drawing/boardPaths";
import type { GridMark } from "../drawing/grid";
import type { GridWeights } from "../drawing/grid";
import { grid } from "../drawing/grid";

/** The printed template's layout, in inches unless a name says otherwise. */
const PRINT_LAYOUT = {
  /** Room around the drawing for the dimension lines and labels. */
  pad: { left: 0.6, top: 0.3, right: 1.05, bottom: 0.75 },
  /** How far the wood is drawn below the deepest point, and the face past the profile. */
  below: 0.25,
  pastFace: 0.4,
  /** The labels' size. */
  font: 0.11,
  /** The printable width of a letter page with half-inch margins. */
  pageWidth: 7.5,
  /** Coordinates are rounded to this many parts of an inch. */
  precision: 10000,
  /** How far the grid runs past the board edge and above the highest point. */
  gridMargin: 0.25,
  /** The grid labels' size, and their gap from the grid. */
  gridFont: 0.075,
  gridGap: 0.05,
  /** How far the width's dimension line sits below the grid labels, and its label below it. */
  dimDrop: 0.15,
  dimLabelDrop: 0.2,
  /** How far the depth's dimension line sits right of the board, and its label right of it. */
  dimGap: 0.25,
  dimLabelGap: 0.1,
  /** Half the length of the ticks that end a dimension line. */
  dimTick: 0.06,
  /** The 0,0 dot's radius, and its label's offset up and left. */
  originRadius: 0.025,
  originLabelGap: 0.05,
} as const;

/** The calibration bar's length, and its layout in inches. */
const CALIBRATION_IN = 2;
const CALIBRATION = {
  /** Room on each side of the bar, and the drawing's height. */
  inset: 0.1,
  height: 0.45,
  /** The bar's top and thickness, where its ticks start, and their ends. */
  barTop: 0.05,
  barHeight: 0.08,
  tickTop: 0.13,
  inchTickEnd: 0.3,
  quarterTickEnd: 0.2,
  /** The ticks per inch, and the inch labels' baseline. */
  ticksPerInch: 4,
  labelY: 0.42,
} as const;

const P = PRINT_LAYOUT;
const C = CALIBRATION;

function round4(v: number): number {
  return Math.round(v * P.precision) / P.precision;
}

function Calibration(): JSX.Element {
  const ticks = Array.from(
    { length: CALIBRATION_IN * C.ticksPerInch + 1 },
    (_, i) => i / C.ticksPerInch,
  );
  const inches = Array.from({ length: CALIBRATION_IN + 1 }, (_, i) => i);
  return (
    <svg
      className="calibration"
      width={`${CALIBRATION_IN + 2 * C.inset}in`}
      height={`${C.height}in`}
      viewBox={`0 0 ${CALIBRATION_IN + 2 * C.inset} ${C.height}`}
      role="img"
      aria-label={`Calibration bar, ${CALIBRATION_IN} inches`}
    >
      <rect
        x={C.inset}
        y={C.barTop}
        width={CALIBRATION_IN}
        height={C.barHeight}
        className="cal-bar"
      />
      {ticks.map((t) => (
        <line
          key={t}
          x1={C.inset + t}
          x2={C.inset + t}
          y1={C.tickTop}
          y2={t % 1 === 0 ? C.inchTickEnd : C.quarterTickEnd}
          className="cal-tick"
        />
      ))}
      {inches.map((t) => (
        <text key={t} x={C.inset + t} y={C.labelY} className="cal-label" textAnchor="middle">
          {t}″
        </text>
      ))}
    </svg>
  );
}

type GridWeight = "t-g16" | "t-g4" | "t-gin";

function gridWeight(sixteenths: number): GridWeight {
  if (sixteenths % 16 === 0) return "t-gin";
  return sixteenths % 4 === 0 ? "t-g4" : "t-g16";
}

const WEIGHTS: GridWeights<GridWeight> = {
  of: gridWeight,
  rank: { "t-g16": 0, "t-g4": 1, "t-gin": 2 },
};

/** The grid's lines, heavier every 1⁄4″ and every inch, lightest first. */
function TemplateGrid({
  f,
  marks,
}: {
  f: Frame;
  marks: ReadonlyArray<GridMark<GridWeight>>;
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
  marks: ReadonlyArray<GridMark<GridWeight>>,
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

/** Where the drawn board ends on the right: its right edge, or a little past a one-sided face. */
function boardEnd(board: BoardLayout): number {
  return board.right === undefined ? board.left.endX + P.pastFace : board.right.start[0];
}

/**
 * The board at 1:1 with its edges, face and overall dimensions, and, as on screen, the corner the
 * cut removed with 0,0 marked where the board edge meets the face. Mirrored, it reads as the board
 * seen from the other end; the labels stay readable.
 */
function ProfileFigure({
  board,
  name,
  mirrored,
}: {
  board: BoardLayout;
  name: string;
  mirrored: boolean;
}): JSX.Element {
  const { left, right } = board;
  const x0 = left.start[0];
  const xEnd = boardEnd(board);
  const lowest = board.endY - board.depth;
  const highest = board.endY + board.rise;
  const base = lowest - P.below;
  const width = round4(P.pad.left + xEnd - x0 + P.pad.right);
  const height = round4(P.pad.top + board.rise + board.endY - base + P.pad.bottom);
  const f: Frame = { scale: 1, ox: P.pad.left - x0, oy: P.pad.top + board.rise + board.endY };
  const X = (x: number): number => round4(f.ox + x);
  const Y = (y: number): number => round4(f.oy - y);
  const M = (x: number): number => (mirrored ? round4(width - x) : x);
  const paths = boardPaths(board, f, base, xEnd);
  const marks = grid(
    [x0, board.endY],
    { x0: x0 - P.gridMargin, x1: xEnd, y0: base, y1: highest + P.gridMargin },
    WEIGHTS,
  );
  const dimRight = right === undefined ? left.endX : xEnd;
  const dimY = Y(base) + P.gridGap + P.gridFont + P.dimDrop;
  const labels = gridLabels(marks, X, Y);
  const dimX = X(xEnd) + P.dimGap;
  return (
    <svg
      className="template-profile"
      width={`${width}in`}
      height={`${height}in`}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`${mirrored ? "Mirror image" : "Full-size profile"}: ${name}`}
    >
      <g transform={mirrored ? `translate(${width} 0) scale(-1 1)` : undefined}>
        <path className="t-uncut" d={paths.uncut} />
        <path className="t-wood" d={paths.wood} />
        <TemplateGrid f={f} marks={marks} />
        {paths.face !== undefined && <path className="t-face" d={paths.face} />}
        <path className="t-profile" d={runData(f, left.path)} />
        {board.center.length > 0 && <path className="t-profile" d={runData(f, board.center)} />}
        {right !== undefined && <path className="t-profile" d={runData(f, right.path)} />}
        {paths.edges.map((d, k) => (
          <path key={k} className="t-edge" d={d} />
        ))}
        <circle className="t-origin" cx={X(x0)} cy={Y(board.endY)} r={P.originRadius} />
        <line className="t-dim" x1={X(x0)} x2={X(dimRight)} y1={dimY} y2={dimY} />
        <line className="t-dim" x1={X(x0)} x2={X(x0)} y1={dimY - P.dimTick} y2={dimY + P.dimTick} />
        <line
          className="t-dim"
          x1={X(dimRight)}
          x2={X(dimRight)}
          y1={dimY - P.dimTick}
          y2={dimY + P.dimTick}
        />
        <line className="t-dim" x1={dimX} x2={dimX} y1={Y(lowest)} y2={Y(highest)} />
        <line
          className="t-dim"
          x1={dimX - P.dimTick}
          x2={dimX + P.dimTick}
          y1={Y(lowest)}
          y2={Y(lowest)}
        />
        <line
          className="t-dim"
          x1={dimX - P.dimTick}
          x2={dimX + P.dimTick}
          y1={Y(highest)}
          y2={Y(highest)}
        />
      </g>
      {labels.map((l) => (
        <text
          key={`${l.side ? "y" : "x"} ${l.text}`}
          className="t-glab"
          x={M(round4(l.x))}
          y={round4(l.y)}
          fontSize={P.gridFont}
          textAnchor={!l.side ? "middle" : mirrored ? "start" : "end"}
        >
          {l.text}
        </text>
      ))}
      <text
        className="t-origin-label"
        x={M(round4(X(x0) - P.originLabelGap))}
        y={round4(Y(board.endY) - P.originLabelGap)}
        fontSize={P.font}
        textAnchor={mirrored ? "start" : "end"}
      >
        0,0
      </text>
      <text
        className="t-label"
        x={M((X(x0) + X(dimRight)) / 2)}
        y={dimY + P.dimLabelDrop}
        fontSize={P.font}
        textAnchor="middle"
      >
        {frac(dimRight - x0)} {right === undefined ? "on" : "wide"}
      </text>
      <text
        className="t-label"
        x={M(dimX + P.dimLabelGap)}
        y={(Y(lowest) + Y(highest)) / 2 + P.font / 3}
        fontSize={P.font}
        textAnchor={mirrored ? "end" : "start"}
      >
        {frac(board.depth + board.rise)} {right === undefined ? "down" : "deep"}
      </text>
    </svg>
  );
}

function SideHeading({ text }: { text: string }): JSX.Element {
  return (
    <tr className="side-heading">
      <th colSpan={4}>{text}</th>
    </tr>
  );
}

function ElementRows({
  elements,
  naming,
  twoSided,
  center = false,
}: {
  elements: ReadonlyArray<ProfileElement>;
  naming: NamingResult;
  twoSided: boolean;
  center?: boolean;
}): JSX.Element {
  return (
    <>
      {elements.map((e, k) => (
        <tr key={e.id}>
          <td>{center ? "℄" : k + 1}</td>
          <td>{naming.labels[k]}</td>
          <td>{naming.codes[k]}</td>
          <td>
            {center
              ? specsBrief(e, centerSpecs(e))
              : cardBrief(e, { innermost: k === 0 && !twoSided })}
          </td>
        </tr>
      ))}
    </>
  );
}

/**
 * The printable full-size template: the profile at 1:1 with its board edge,
 * face and overall dimensions, its mirror image for the other end of the board, a calibration bar
 * to check the printer's scale, the name and codes, and each element's sizes, one side after the
 * other for a two-sided profile. Hidden on screen; the print stylesheet shows only this.
 */
export function PrintTemplate({
  left,
  analysis,
  right,
  rightAnalysis,
  board,
  title,
  measures,
}: {
  left: ReadonlyArray<ProfileElement>;
  analysis: Analysis;
  right: RightSide;
  rightAnalysis: Analysis;
  board: BoardLayout;
  title: ProfileTitle;
  measures: string;
}): JSX.Element {
  const { codes, name } = title;
  const twoSided = board.right !== undefined;
  const tooWide = P.pad.left + boardEnd(board) - board.left.start[0] + P.pad.right > P.pageWidth;

  return (
    <section className="print-template" aria-label="Printable template">
      <h1>{name}</h1>
      <p className="codes">
        Code {codes.withSteps}
        {codes.withoutSteps !== codes.withSteps && (
          <> · without step letters {codes.withoutSteps}</>
        )}
      </p>
      <p>{measures}</p>
      <div className="calibration-row">
        <Calibration />
        <p>
          This bar should measure exactly {CALIBRATION_IN}″. If it doesn’t, print at 100% (“Actual
          size”), not “Fit to page”.
        </p>
      </div>
      {tooWide && (
        <p className="warning">
          This profile is wider than a letter page; print it in landscape or on larger paper.
        </p>
      )}
      <div className="figures">
        <figure>
          <ProfileFigure board={board} name={name} mirrored={false} />
          <figcaption>
            This end: viewed from the rear of the plane, board edge on the left.
          </figcaption>
        </figure>
        <figure>
          <ProfileFigure board={board} name={name} mirrored />
          <figcaption>Mirror image, for the other end of the board.</figcaption>
        </figure>
      </div>
      <table className="template-elements">
        <thead>
          <tr>
            <th>#</th>
            <th>Element</th>
            <th>Code</th>
            <th>Sizes</th>
          </tr>
        </thead>
        <tbody>
          {twoSided && <SideHeading text="Left side" />}
          <ElementRows elements={left} naming={analysis.naming} twoSided={twoSided} />
          {twoSided && hasCenter(right.center) && (
            <>
              <SideHeading text="Center" />
              <ElementRows
                elements={[right.center]}
                naming={nameProfile(
                  [right.center],
                  buildProfile([right.center]),
                  DEFAULT_NAMING_OPTIONS,
                )}
                twoSided
                center
              />
            </>
          )}
          {twoSided && (
            <SideHeading
              text={right.mirror ? "Right side: the left side’s mirror image" : "Right side"}
            />
          )}
          {twoSided && !right.mirror && (
            <ElementRows elements={right.elements} naming={rightAnalysis.naming} twoSided />
          )}
        </tbody>
      </table>
      <p className="foot">
        Full size. Innermost element first in the table{twoSided ? ", on each side" : ""}.
      </p>
    </section>
  );
}
