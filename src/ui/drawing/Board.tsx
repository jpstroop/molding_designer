import type { JSX } from "react";
import type { BoardLayout } from "../../core/geometry/board";
import type { Profile } from "../../core/geometry/build";
import type { Frame } from "../../core/geometry/svgPath";
import { polylineData } from "../../core/geometry/svgPath";
import type { ChordMark } from "./boardMarks";
import { ORIGIN_TEXT } from "./boardMarks";
import { originMark } from "./boardMarks";
import { boardPaths } from "./boardPaths";
import type { GridLine } from "./viewport";
import type { PlacedGridLabel } from "./viewport";
import type { Viewport } from "./viewport";
import { SCREEN_LAYOUT } from "./screenLayout";

/** The bottom of the drawing in the core's coordinates, where the wood ends. */
function boardBase(view: Viewport): number {
  return view.yb + view.faceY;
}

function Walls({ f, profile }: { readonly f: Frame; readonly profile: Profile }): JSX.Element {
  return (
    <>
      {profile.walls.map((w) => (
        <path
          key={`${w.k} ${w.face ? "face" : "step"} ${w.x}`}
          className="wall"
          d={polylineData(f, [
            [w.x, w.y1],
            [w.x, w.y2],
          ])}
        />
      ))}
    </>
  );
}

function GridMarks({
  lines,
  labels,
}: {
  readonly lines: ReadonlyArray<GridLine>;
  readonly labels: ReadonlyArray<PlacedGridLabel>;
}): JSX.Element {
  return (
    <>
      {lines.map((l) => (
        <line
          key={`${l.x1} ${l.y1} ${l.x2} ${l.y2}`}
          className={l.weight}
          x1={l.x1}
          y1={l.y1}
          x2={l.x2}
          y2={l.y2}
        />
      ))}
      {labels.map((l) => (
        <text
          key={`${l.anchor} ${l.x} ${l.y}`}
          className="glab"
          x={l.x}
          y={l.y}
          fontSize={SCREEN_LAYOUT.gridLabelSize}
          textAnchor={l.anchor}
        >
          {l.text}
        </text>
      ))}
    </>
  );
}

function Chord({ chord }: { readonly chord: ChordMark }): JSX.Element {
  const [x1, y1] = chord.from;
  const [x2, y2] = chord.to;
  return (
    <>
      <line className="chord" x1={x1} y1={y1} x2={x2} y2={y2} />
      <text
        className="chord-label"
        x={chord.at[0]}
        y={chord.at[1]}
        fontSize={SCREEN_LAYOUT.chordLabelSize}
      >
        {chord.text}
      </text>
    </>
  );
}

/**
 * The grid, the wood with its edges and face, the walls and the `chord` unless it is undefined.
 * A faint dashed line shows the corner the cut removed, the board edge carried up to the
 * face and the face carried back to the edge, and a dot marks 0,0 where they meet, which the grid
 * labels count from. A one-sided board's face runs on to the right of the drawing; a two-sided
 * board ends at its right edge, has a dotted line down its center instead of chords, and its
 * center element is drawn with the elements.
 */
export function Board({
  view,
  lines,
  labels,
  board,
  empty,
  chord,
}: {
  readonly view: Viewport;
  readonly lines: ReadonlyArray<GridLine>;
  readonly labels: ReadonlyArray<PlacedGridLabel>;
  readonly board: BoardLayout;
  readonly empty: boolean;
  readonly chord: ChordMark | undefined;
}): JSX.Element {
  const f = view.frame;
  const { left, right } = board;
  const base = boardBase(view);
  const paths = boardPaths(board, f, base, view.xr);
  const origin = originMark(board, f);
  return (
    <>
      <GridMarks lines={lines} labels={labels} />
      {!empty && <path className="uncut" d={paths.uncut} />}
      <path className="wood" d={paths.wood} />
      {paths.edges.map((d, k) => (
        <path key={k} className="edge" d={d} />
      ))}
      {paths.face !== undefined && <path className="face" d={paths.face} />}
      <Walls f={f} profile={left} />
      {right !== undefined && <Walls f={f} profile={right} />}
      {chord !== undefined && <Chord chord={chord} />}
      <circle
        className="origin"
        cx={origin.at[0]}
        cy={origin.at[1]}
        r={SCREEN_LAYOUT.originRadius}
      />
      <text
        className="origin-label"
        x={origin.label[0]}
        y={origin.label[1]}
        fontSize={SCREEN_LAYOUT.originLabelSize}
        textAnchor="end"
      >
        {ORIGIN_TEXT}
      </text>
      {right !== undefined && (
        <path
          className="center-line"
          d={polylineData(f, [
            [(left.endX + right.endX) / 2, view.yt + view.faceY],
            [(left.endX + right.endX) / 2, base],
          ])}
        />
      )}
    </>
  );
}
