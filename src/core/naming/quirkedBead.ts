import { CONFIG } from "../config";
import type { Element } from "../element";
import type { Profile } from "../geometry/build";
import type { Fix } from "./whelan";
import type { NamingNote } from "./whelan";

const RAD = 180 / Math.PI;
const FINE = 64;

function riseAt(b: Profile, k: number): number {
  let rise = 0;
  for (const w of b.walls) if (w.k === k && w.y2 > w.y1) rise += w.y2 - w.y1;
  return rise;
}

function lowerFix(e: Element): Fix | undefined {
  const limit = (e.w / 2) * Math.tan((CONFIG.quirkSlopeDeg / 2) * (Math.PI / 180));
  const h = Math.ceil(limit * FINE - 1) / FINE;
  return h < CONFIG.minChordHeight
    ? undefined
    : { label: `Lower it under ${CONFIG.quirkSlopeDeg}°`, patch: { h } };
}

/**
 * The note for a bead (element k) that starts below the surface and rises at the quirk slope or
 * steeper: by Whelan's definitions it is then a QUIRK BEAD, or a QUIRK OVOLO when it isn't a half
 * circle (p. 397). Below the surface means a wall rises at its inner end, or a dropped fillet no
 * wider than half its drop, a quirk's bottom (p. 396), lies between it and that wall.
 */
export function quirkedBeadNote(
  e: Element,
  k: number,
  els: ReadonlyArray<Element>,
  b: Profile,
): NamingNote | undefined {
  if (e.type !== "bead") return undefined;
  const phi = (b.ends[k] as Profile["ends"][number]).end.phi;
  const slope = Math.atan2(Math.abs(Math.sin(phi)), Math.abs(Math.cos(phi))) * RAD;
  if (slope < CONFIG.quirkSlopeDeg - CONFIG.eps) return undefined;
  const inner = els[k - 1];
  // INTERPRETATION: an arc is quirked only where it starts below the surface, at a drop or from a
  // dropped fillet narrow enough to be a quirk's bottom (Whelan pp. 396–97).
  const fromDrop = riseAt(b, k) > CONFIG.eps;
  const fromNarrowFillet =
    !fromDrop &&
    inner !== undefined &&
    inner.type === "fillet" &&
    Math.abs(e.step) < CONFIG.eps &&
    riseAt(b, k - 1) > CONFIG.eps &&
    inner.w <= riseAt(b, k - 1) / 2 + CONFIG.eps;
  if (!fromDrop && !fromNarrowFillet) return undefined;
  // Whelan p. 397: QUIRK BEAD only for a circular arc that reaches the vertical at its outer end.
  const what = e.h >= e.w / 2 - CONFIG.tol ? "QUIRK BEAD" : "QUIRK OVOLO";
  const where = fromDrop
    ? "It starts below the surface"
    : "It starts from a dropped fillet no wider than half its drop, the bottom of a quirk (Whelan, p. 396),";
  const text = `${where} and rises at ${Math.round(slope)}°. Whelan counts an arc that rises at ${CONFIG.quirkSlopeDeg}° or more at its inner end as quirked, so by his definitions this is a ${what} (Whelan, p. 397). Lower it to keep a plain BEAD, or place a quirk.`;
  const fix = lowerFix(e);
  return fix === undefined ? { level: "warn", text } : { level: "warn", text, fix };
}
