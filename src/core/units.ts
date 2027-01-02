import { CONFIG } from "./config";

/** One sixteenth of an inch, the display and slider resolution. */
export const SIXTEENTH = 0.0625;

/** One thirty-second of an inch, the resolution of a quirk's bottom width. */
export const THIRTY_SECOND = 0.03125;

function lowestTerms(count: number, parts: number): string {
  const whole = Math.floor(count / parts);
  let r = count % parts;
  let d = parts;
  while (r !== 0 && r % 2 === 0) {
    r /= 2;
    d /= 2;
  }
  if (r === 0) return `${whole}″`;
  return `${whole !== 0 ? `${whole} ` : ""}${r}⁄${d}″`;
}

/**
 * How many `parts` of an inch `a` is nearest to. A tie rounds up, even one that floating-point
 * error puts just under.
 */
function nearestCount(a: number, parts: 16 | 32): number {
  return Math.round(a * parts + CONFIG.eps);
}

function marked(v: number, parts: 16 | 32): string {
  const a = Math.abs(v);
  const n = nearestCount(a, parts);
  const exact = Math.abs(a - n / parts) * 16 < CONFIG.exactSixteenth - CONFIG.eps;
  return (exact ? "" : "≈") + (v < 0 && n !== 0 ? "−" : "") + lowestTerms(n, parts);
}

/**
 * Formats inches as a fraction to the nearest sixteenth, using Unicode ⁄ and ″,
 * with ≈ when the value isn't an exact sixteenth.
 */
export function frac(v: number): string {
  return marked(v, 16);
}

/**
 * Formats inches as {@link frac} does, but to the nearest thirty-second, with ≈ when the value
 * isn't an exact thirty-second.
 */
export function markedFrac32(v: number): string {
  return marked(v, 32);
}

/**
 * Formats a length that is never zero, such as a radius, as {@link frac} does, but to the nearest
 * half, quarter and so on of a sixteenth when it would read as 0″.
 */
export function fracAboveZero(v: number): string {
  return nearestCount(v, 16) > 0 ? frac(v) : `≈1⁄${2 ** Math.round(-Math.log2(v))}″`;
}

/**
 * Formats a quirk's bottom width to the nearest thirty-second, with ≈ only when it reads as a
 * sixteenth and isn't one.
 */
export function frac32(v: number): string {
  const n = nearestCount(Math.abs(v), 32);
  return n % 2 === 0 ? frac(v) : lowestTerms(n, 32);
}

/** Formats an angle in degrees to the nearest tenth, with ≈ when it isn't exact. */
export function degreesText(v: number): string {
  const tenth = Math.round(v * 10) / 10;
  return `${Math.abs(v - tenth) < CONFIG.eps ? "" : "≈"}${tenth}°`;
}

/** Rounds to the nearest multiple of `step`. */
export function snapTo(v: number, step: number): number {
  return Math.round(v / step) * step;
}
