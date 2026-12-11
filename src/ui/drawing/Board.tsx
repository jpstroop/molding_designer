import type { JSX } from "react";
import { CONFIG } from "../../core/config";
import type { BoardLayout } from "../../core/geometry/board";
import type { Profile } from "../../core/geometry/build";
import { frac } from "../../core/units";
import type { Frame } from "../../core/geometry/svgPath";
import { polylineData } from "../../core/geometry/svgPath";
import { toScreen } from "../../core/geometry/svgPath";
import { boardPaths } from "./boardPaths";
import type { GridLabel } from "./viewport";
import type { GridLine } from "./viewport";
import type { Viewport } from "./viewport";
import { SCREEN_LAYOUT } from "./viewport";

/** The bottom of the drawing in the core's coordinates, where the wood ends. */
export function boardBase(view: Viewport): number {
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
  readonly labels: ReadonlyArray<GridLabel>;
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
          textAnchor={l.anchor}
        >
          {l.text}
        </text>
      ))}
    </>
  );
}

function Chord({
  f,
  profile,
}: {
  readonly f: Frame;
  readonly profile: Profile;
}): JSX.Element | null {
  if (profile.chord <= CONFIG.minChord) return null;
  const [c0x, c0y] = toScreen(f, profile.start);
  const [c1x, c1y] = toScreen(f, [profile.endX, profile.endY]);
  return (
    <>
      <line className="chord" x1={c0x} y1={c0y} x2={c1x} y2={c1y} />
      <text
        className="chord-label"
        x={(c0x + c1x) / 2 + SCREEN_LAYOUT.chordLabelDx}
        y={(c0y + c1y) / 2 + SCREEN_LAYOUT.chordLabelDy}
      >
        chord {frac(profile.chord)}
      </text>
    </>
  );
}

/**
 * The grid, the wood with its edges and face, the walls and, with `chord`, the chord.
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
  readonly labels: ReadonlyArray<GridLabel>;
  readonly board: BoardLayout;
  readonly empty: boolean;
  readonly chord: boolean;
}): JSX.Element {
  const f = view.frame;
  const { left, right } = board;
  const base = boardBase(view);
  const paths = boardPaths(board, f, base, view.xr);
  const [ox, oy] = toScreen(f, [left.start[0], board.endY]);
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
      {chord && !empty && right === undefined && <Chord f={f} profile={left} />}
      <circle className="origin" cx={ox} cy={oy} r={SCREEN_LAYOUT.originRadius} />
      <text
        className="origin-label"
        x={ox - SCREEN_LAYOUT.originLabelGap}
        y={oy - SCREEN_LAYOUT.originLabelGap}
        textAnchor="end"
      >
        0,0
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
