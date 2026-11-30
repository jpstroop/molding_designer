import type { JSX } from "react";
import type { Analysis } from "../../core/analysis";
import type { Element } from "../../core/element";
import type { Profile } from "../../core/geometry/build";
import type { Frame } from "../../core/geometry/svgPath";
import { lineTo } from "../../core/geometry/svgPath";
import { pathCommands } from "../../core/geometry/svgPath";
import { polylineData } from "../../core/geometry/svgPath";
import { runData } from "../../core/geometry/svgPath";
import type { NamingOptions } from "../../core/naming/whelan";
import { codeVariants } from "../../core/naming/codes";
import { frac } from "../../core/units";
import { dimensionsText } from "../summary/dimensions";
import { cardBrief } from "../sequence/cardBrief";

/** Room around the drawing, in inches, for the dimension lines and labels. */
const PAD = { left: 0.3, top: 0.3, right: 0.9, bottom: 0.6 };
/** How far the wood is drawn below the deepest point, and the face past the profile. */
const BELOW = 0.25;
const PAST_FACE = 0.4;
const FONT = 0.11;
/** The printable width of a letter page with half-inch margins. */
const PAGE_WIDTH = 7.5;
const CALIBRATION_IN = 2;

function n(v: number): number {
  return Math.round(v * 10000) / 10000;
}

function Calibration(): JSX.Element {
  const ticks = Array.from({ length: CALIBRATION_IN * 4 + 1 }, (_, i) => i / 4);
  return (
    <svg
      className="calibration"
      width={`${CALIBRATION_IN + 0.2}in`}
      height="0.45in"
      viewBox={`0 0 ${CALIBRATION_IN + 0.2} 0.45`}
      role="img"
      aria-label={`Calibration bar, ${CALIBRATION_IN} inches`}
    >
      <rect x={0.1} y={0.05} width={CALIBRATION_IN} height={0.08} className="cal-bar" />
      {ticks.map((t) => (
        <line
          key={t}
          x1={0.1 + t}
          x2={0.1 + t}
          y1={0.13}
          y2={t % 1 === 0 ? 0.3 : 0.2}
          className="cal-tick"
        />
      ))}
      {[0, 1, 2].map((t) => (
        <text key={t} x={0.1 + t} y={0.42} className="cal-label" textAnchor="middle">
          {t}″
        </text>
      ))}
    </svg>
  );
}

/**
 * The profile at 1:1 with its board edge, face and overall dimensions. Mirrored, it reads as the
 * profile seen from the other end of the board; the labels stay readable.
 */
function ProfileFigure({
  profile,
  name,
  mirrored,
}: {
  profile: Profile;
  name: string;
  mirrored: boolean;
}): JSX.Element {
  const x0 = profile.start[0];
  const faceEnd = profile.endX + PAST_FACE;
  const width = n(PAD.left + faceEnd - x0 + PAD.right);
  const height = n(PAD.top + profile.endY + BELOW + PAD.bottom);
  const f: Frame = { scale: 1, ox: PAD.left - x0, oy: PAD.top + profile.endY };
  const X = (x: number): number => n(f.ox + x);
  const Y = (y: number): number => n(f.oy - y);
  const M = (x: number): number => (mirrored ? n(width - x) : x);
  const base = -BELOW;
  const wood = [
    polylineData(f, [[x0, base], profile.start]),
    pathCommands(f, profile.path),
    lineTo(f, [faceEnd, profile.endY]),
    lineTo(f, [faceEnd, base]),
    "Z",
  ].join(" ");
  const dimY = Y(base) + 0.2;
  const dimX = X(faceEnd) + 0.25;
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
        <path className="t-wood" d={wood} />
        <path
          className="t-face"
          d={polylineData(f, [
            [profile.endX, profile.endY],
            [faceEnd, profile.endY],
          ])}
        />
        <path className="t-profile" d={runData(f, profile.path)} />
        <path className="t-edge" d={polylineData(f, [[x0, base], profile.start])} />
        <line className="t-dim" x1={X(x0)} x2={X(profile.endX)} y1={dimY} y2={dimY} />
        <line className="t-dim" x1={X(x0)} x2={X(x0)} y1={dimY - 0.06} y2={dimY + 0.06} />
        <line
          className="t-dim"
          x1={X(profile.endX)}
          x2={X(profile.endX)}
          y1={dimY - 0.06}
          y2={dimY + 0.06}
        />
        <line className="t-dim" x1={dimX} x2={dimX} y1={Y(0)} y2={Y(profile.endY)} />
        <line className="t-dim" x1={dimX - 0.06} x2={dimX + 0.06} y1={Y(0)} y2={Y(0)} />
        <line
          className="t-dim"
          x1={dimX - 0.06}
          x2={dimX + 0.06}
          y1={Y(profile.endY)}
          y2={Y(profile.endY)}
        />
      </g>
      <text
        className="t-label"
        x={M((X(x0) + X(profile.endX)) / 2)}
        y={dimY + 0.2}
        fontSize={FONT}
        textAnchor="middle"
      >
        {frac(profile.width)} on
      </text>
      <text
        className="t-label"
        x={M(dimX + 0.1)}
        y={(Y(0) + Y(profile.endY)) / 2 + FONT / 3}
        fontSize={FONT}
        textAnchor={mirrored ? "end" : "start"}
      >
        {frac(profile.depth)} down
      </text>
    </svg>
  );
}

/**
 * The printable full-size template: the profile at 1:1 with its board edge,
 * face and overall dimensions, its mirror image for the other end of the board, a calibration bar
 * to check the printer's scale, the name and codes, and each element's sizes. Hidden on screen;
 * the print stylesheet shows only this.
 */
export function PrintTemplate({
  els,
  analysis,
  opts,
}: {
  els: ReadonlyArray<Element>;
  analysis: Analysis;
  opts: NamingOptions;
}): JSX.Element {
  const { profile, naming } = analysis;
  const codes = codeVariants(els, opts, analysis);
  const tooWide = PAD.left + profile.endX + PAST_FACE - profile.start[0] + PAD.right > PAGE_WIDTH;

  return (
    <section className="print-template" aria-label="Printable template">
      <h1>{naming.name}</h1>
      <p className="codes">
        Code {codes.withSteps}
        {codes.withoutSteps !== codes.withSteps && (
          <> · without step letters {codes.withoutSteps}</>
        )}
      </p>
      <p>{dimensionsText(profile, els.length)}</p>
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
          <ProfileFigure profile={profile} name={naming.name} mirrored={false} />
          <figcaption>
            This end: viewed from the rear of the plane, board edge on the left.
          </figcaption>
        </figure>
        <figure>
          <ProfileFigure profile={profile} name={naming.name} mirrored />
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
          {els.map((e, k) => (
            <tr key={e.id}>
              <td>{k + 1}</td>
              <td>{naming.labels[k]}</td>
              <td>{naming.codes[k]}</td>
              <td>{cardBrief(e, k === 0)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="foot">Full size. Innermost element first in the table.</p>
    </section>
  );
}
