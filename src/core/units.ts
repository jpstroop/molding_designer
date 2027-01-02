import { CONFIG } from "./config";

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
  const exact = Math.abs(a * 16 - n) < CONFIG.exactSixteenth;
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

/**
 * Formats a length that is never zero, such as a radius, as {@link frac} does, but to the nearest
 * half, quarter and so on of a sixteenth when it would read as 0″.
 */
export function fracAboveZero(v: number): string {
  return v * 16 >= 0.5 ? frac(v) : `≈1⁄${2 ** Math.round(-Math.log2(v))}″`;
}

/** Formats inches to the nearest thirty-second, for a quirk's bottom width. */
export function frac32(v: number): string {
  const n = Math.round(Math.abs(v) * 32);
  if (n % 2 === 0) return frac(v);
  const whole = Math.floor(n / 32);
  return (whole !== 0 ? `${whole} ` : "") + `${n % 32}⁄32″`;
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
