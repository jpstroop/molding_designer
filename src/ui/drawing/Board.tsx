import type { JSX } from "react";
import type { Profile } from "../../core/geometry/build";
import type { Point } from "../../core/geometry/primitives";
import { frac } from "../../core/units";
import { lineTo } from "../../core/geometry/svgPath";
import { pathCommands } from "../../core/geometry/svgPath";
import { polylineData } from "../../core/geometry/svgPath";
import { toScreen } from "../../core/geometry/svgPath";
import type { GridLabel } from "./viewport";
import type { GridLine } from "./viewport";
import type { Viewport } from "./viewport";

const MIN_CHORD = 0.05;

/** The bottom of the drawing in the core's coordinates, where the wood ends. */
export function boardBase(v: Viewport): number {
  return v.yb + v.faceY;
}

/** The grid, the wood with its edge and face, the walls and the chord. */
export function Board({
  v,
  lines,
  labels,
  profile,
  empty,
}: {
  v: Viewport;
  lines: ReadonlyArray<GridLine>;
  labels: ReadonlyArray<GridLabel>;
  profile: Profile;
  empty: boolean;
}): JSX.Element {
  const f = v.frame;
  const start = profile.start;
  const base = boardBase(v);
  const end: Point = [profile.endX, profile.endY];
  const wood = [
    polylineData(f, [[start[0], base], start]),
    pathCommands(f, profile.path),
    lineTo(f, [v.xr, profile.endY]),
    lineTo(f, [v.xr, base]),
    "Z",
  ].join(" ");
  const [c0x, c0y] = toScreen(f, start);
  const [c1x, c1y] = toScreen(f, end);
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
      <path className="wood" d={wood} />
      <path className="edge" d={polylineData(f, [[start[0], base], start])} />
      <path className="face" d={polylineData(f, [end, [v.xr, profile.endY]])} />
      {profile.walls.map((w) => (
        <path
          key={`${w.k} ${w.face ? "face" : "step"}`}
          className="wall"
          d={polylineData(f, [
            [w.x, w.y1],
            [w.x, w.y2],
          ])}
        />
      ))}
      {!empty && profile.chord > MIN_CHORD && (
        <>
          <line className="chord" x1={c0x} y1={c0y} x2={c1x} y2={c1y} />
          <text className="chord-label" x={(c0x + c1x) / 2 + 8} y={(c0y + c1y) / 2 + 16}>
            chord {frac(profile.chord)}
          </text>
        </>
      )}
    </>
  );
}
