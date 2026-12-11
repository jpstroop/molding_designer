import type { JSX } from "react";

/** The calibration bar's length, in inches. */
export const CALIBRATION_IN = 2;

/** The calibration bar's layout, in inches. */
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

const C = CALIBRATION;

/** A bar {@link CALIBRATION_IN} inches long, ticked every quarter inch, to check a print's scale. */
export function Calibration(): JSX.Element {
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
