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
  /** The ticks per inch, and their thickness. */
  ticksPerInch: 4,
  tickWidth: 0.01,
  /** The inch labels' baseline and size. */
  labelY: 0.42,
  labelFont: 0.11,
} as const;

const C = CALIBRATION;

/** Where the tick at `t` inches is centered: on its mark, or just inside it at the bar's ends. */
function tickCenter(t: number): number {
  const half = C.tickWidth / 2;
  return C.inset + Math.min(Math.max(t, half), CALIBRATION_IN - half);
}

/** How the label at `t` inches is anchored: centered on its mark, or inside it at the bar's ends. */
function labelAnchor(t: number): "start" | "middle" | "end" {
  if (t === 0) return "start";
  return t === CALIBRATION_IN ? "end" : "middle";
}

/**
 * A bar {@link CALIBRATION_IN} inches long, ticked every quarter inch, to check a print's scale.
 * Its end ticks and labels stay within its length, so its ends are the only edges to measure.
 */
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
          x1={tickCenter(t)}
          x2={tickCenter(t)}
          y1={C.tickTop}
          y2={t % 1 === 0 ? C.inchTickEnd : C.quarterTickEnd}
          strokeWidth={C.tickWidth}
          className="cal-tick"
        />
      ))}
      {inches.map((t) => (
        <text
          key={t}
          x={C.inset + t}
          y={C.labelY}
          fontSize={C.labelFont}
          className="cal-label"
          textAnchor={labelAnchor(t)}
        >
          {t}″
        </text>
      ))}
    </svg>
  );
}
