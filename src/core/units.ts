/** One sixteenth of an inch, the display and slider resolution. */
export const SIXTEENTH = 0.0625;

/** One thirty-second of an inch, the resolution of a quirk's bottom width. */
export const THIRTY_SECOND = 0.03125;

/**
 * Formats inches as a fraction to the nearest sixteenth, using Unicode ⁄ and ″,
 * with ≈ when the value isn't an exact sixteenth.
 */
export function frac(v: number): string {
  const a = Math.abs(v);
  const n = Math.round(a * 16);
  const exact = Math.abs(a * 16 - n) < 0.02;
  const whole = Math.floor(n / 16);
  let r = n % 16;
  let d = 16;
  while (r !== 0 && r % 2 === 0) {
    r /= 2;
    d /= 2;
  }
  let s = whole !== 0 ? String(whole) : "";
  if (r !== 0) s += (whole !== 0 ? " " : "") + `${r}⁄${d}`;
  if (s === "") s = "0";
  return (exact ? "" : "≈") + (v < 0 && n !== 0 ? "−" : "") + s + "″";
}

/** Formats inches to the nearest thirty-second, for a quirk's bottom width. */
export function frac32(v: number): string {
  const n = Math.round(Math.abs(v) * 32);
  if (n % 2 === 0) return frac(v);
  const whole = Math.floor(n / 32);
  return (whole !== 0 ? `${whole} ` : "") + `${n % 32}⁄32″`;
}

/** Rounds to four decimal places, the precision of exported measures. */
export function round4(v: number): number {
  return Math.round(v * 10000) / 10000;
}

/** Rounds to the nearest multiple of `step`. */
export function snapTo(v: number, step: number): number {
  return Math.round(v / step) * step;
}

/** Formats a radius as R plus a fraction, or R≈ and three decimals when it isn't a sixteenth. */
export function radiusLabel(r: number): string {
  const n = r * 16;
  return Math.abs(n - Math.round(n)) < 0.02 ? "R" + frac(r) : `R≈${r.toFixed(3)}″`;
}
