import type { Profile } from "../geometry/build";
import { bounds } from "../geometry/primitives";
import { runData } from "../geometry/svgPath";

/** Room around the outline, in inches, so the stroke isn't clipped. */
const MARGIN = 0.05;
/** Stroke width in inches: a fine line that a cutter or printer can follow. */
const STROKE = 0.01;

function escape(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function num(v: number): string {
  return String(Math.round(v * 10000) / 10000);
}

/**
 * The profile's outline as a full-size SVG: inches as user units, with a
 * physical width and height, from where it leaves the board edge to where it meets the face.
 * Arcs are drawn exactly. SVG's y runs down, so the profile is flipped to be seen upright.
 */
export function profileSvg(profile: Profile, title: string): string {
  const b = bounds(profile.path, [profile.start]);
  const w = b.maxX - b.minX + 2 * MARGIN;
  const h = b.maxY - b.minY + 2 * MARGIN;
  const d = runData({ scale: 1, ox: MARGIN - b.minX, oy: MARGIN + b.maxY }, profile.path);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg xmlns="http://www.w3.org/2000/svg" width="${num(w)}in" height="${num(h)}in" viewBox="0 0 ${num(w)} ${num(h)}">`,
    `  <title>${escape(title)}</title>`,
    `  <path d="${d}" fill="none" stroke="#000" stroke-width="${STROKE}" stroke-linejoin="round" stroke-linecap="round"/>`,
    "</svg>",
    "",
  ].join("\n");
}
