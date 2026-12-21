import type { JSX } from "react";
import { useMemo } from "react";
import { analyze } from "../../core/analysis";
import type { ProfileElementInput } from "../../core/element";
import { createElements } from "../../core/element";
import { buildBoard } from "../../core/geometry/board";
import { findCutSpots } from "../../core/geometry/cutSpots";
import { bounds } from "../../core/geometry/primitives";
import type { Frame } from "../../core/geometry/svgPath";
import { runData } from "../../core/geometry/svgPath";
import { toScreen } from "../../core/geometry/svgPath";
import { NO_CENTER } from "../../core/sides";
import { boardPaths } from "../drawing/boardPaths";
import { SCREEN_LAYOUT } from "../drawing/viewport";

/**
 * The About page's drawings: their scale, and the room around a profile and its face, in inches.
 */
export const ABOUT_FIGURE = {
  ppi: 256,
  margin: 0.125,
  faceRun: 0.25,
} as const;

const F = ABOUT_FIGURE;

/**
 * A small drawing of a one-sided profile built from `figure` through the core, as the designer
 * draws it, with a ring on each spot that can't be cut, captioned with its code and any `note` on
 * how it differs from the starting sizes. The caption starts under the board edge, as the drawing
 * does.
 */
export function CaseFigure({
  figure,
  note,
}: {
  readonly figure: ReadonlyArray<ProfileElementInput>;
  readonly note: string | undefined;
}): JSX.Element {
  const drawn = useMemo(() => {
    const elements = createElements(figure);
    const board = buildBoard(elements, undefined, NO_CENTER);
    const box = bounds(board.left.path, [board.left.start]);
    const top = Math.max(box.maxY, board.endY) + F.margin;
    const base = box.minY - F.margin;
    const faceEnd = board.width + F.faceRun;
    const f: Frame = { scale: F.ppi, ox: F.margin * F.ppi, oy: top * F.ppi };
    return {
      code: analyze(elements).naming.code,
      paths: boardPaths(board, f, base, faceEnd),
      outline: runData(f, board.left.path),
      rings: findCutSpots(board)
        .filter((s) => s.level === "cannotCut")
        .map((s) => toScreen(f, s.at)),
      width: Math.round((faceEnd + 2 * F.margin) * F.ppi),
      height: Math.round((top - base) * F.ppi),
    };
  }, [figure]);
  const { code, paths, width, height } = drawn;
  return (
    <figure className="about-figure">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Drawing of ${code}`}
      >
        <path className="uncut" d={paths.uncut} />
        <path className="wood" d={paths.wood} />
        {paths.edges.map((d, k) => (
          <path key={k} className="edge" d={d} />
        ))}
        {paths.face !== undefined && <path className="face" d={paths.face} />}
        <path className="about-outline" d={drawn.outline} />
        {drawn.rings.map(([x, y], k) => (
          <circle key={k} className="cut-spot" cx={x} cy={y} r={SCREEN_LAYOUT.cutSpotRadius} />
        ))}
      </svg>
      <figcaption style={{ paddingInlineStart: F.margin * F.ppi }}>
        <code>{code}</code>
        {note !== undefined && `, ${note}`}
      </figcaption>
    </figure>
  );
}
