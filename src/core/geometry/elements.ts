import { CONFIG } from "../config";
import type { ProfileElement } from "../element";
import { hasModifier } from "../element";
import { arcSpan } from "../sweep";
import { SIXTEENTH } from "../units";
import type { Primitive } from "./primitives";
import { arc } from "./primitives";
import { endPoint } from "./primitives";
import { flipY } from "./primitives";
import { line } from "./primitives";
import { mirrorRun } from "./primitives";
import type { Run } from "./primitives";
import { runEndingWith } from "./primitives";
import { translate } from "./primitives";

const PI = Math.PI;
const HALF_PI = PI / 2;

/** Sagitta of each hump of a lying ogee of width w and crest-to-trough h. */
function lyingSagitta(w: number, h: number): number {
  return Math.min(Math.max(h / 2, CONFIG.minLyingSagitta), w / 4);
}

/** Radius of a soft astragal's blends, for bead radius r and fillet width f. */
function softBlendRadius(r: number, f: number): number {
  return Math.min(CONFIG.softRhoMax * r, (CONFIG.softRhoRoom * (f * f + 2 * f * r)) / (2 * r));
}

/** Where a beak's convex arc meets its concave arc, and the convex arc's radius. */
function beakGeometry(w: number, h: number): { readonly a: number; readonly c: number } {
  const a = CONFIG.beakSplit * w;
  return { a, c: (a * a + h * h) / (2 * a) };
}

/** Radius of a gothic bead's two arcs. */
function gothicRadius(w: number, h: number): number {
  return ((w * w) / 4 + h * h) / w;
}

/** The fallback width of an element: its own, or 1/16″ if zero, never below the minimum. */
function elementWidth(e: ProfileElement): number {
  return Math.max(e.w !== 0 ? e.w : SIXTEENTH, CONFIG.minDimension);
}

/** The ellipse an arc of `sweep` degrees lies on, and how far its center is beyond the steep end. */
function sweptEllipse(
  w: number,
  rise: number,
  sweep: number,
): {
  readonly angle: number;
  readonly rx: number;
  readonly ry: number;
  readonly beyond: number;
} {
  const { angle, across, up } = arcSpan(sweep);
  const ry = rise / up;
  return { angle, rx: w / across, ry, beyond: ry - rise };
}

/** A convex arc up from its steep end at (0, 0) to its level end at (w, rise). */
function risingConvex(w: number, rise: number, sweep: number): Primitive {
  const { angle, rx, ry, beyond } = sweptEllipse(w, rise, sweep);
  return arc(w, 0 - beyond, rx, ry, HALF_PI + angle, HALF_PI);
}

/** A concave arc down from its steep end at (0, 0) to its level end at (w, −drop). */
function fallingConcave(w: number, drop: number, sweep: number): Primitive {
  const { angle, rx, ry, beyond } = sweptEllipse(w, drop, sweep);
  return arc(w, beyond, rx, ry, PI + (HALF_PI - angle), 1.5 * PI);
}

/** A concave arc of width w from its level end at x up to its steep end at the height `top`. */
function risingConcave(x: number, top: number, w: number, rise: number, sweep: number): Primitive {
  const { angle, rx, ry, beyond } = sweptEllipse(w, rise, sweep);
  return arc(x, top + beyond, rx, ry, -HALF_PI, angle - HALF_PI);
}

function chordArc(w: number, h: number): Primitive {
  const r = ((w * w) / 4 + h * h) / (2 * h);
  const a1 = Math.atan2(r - h, w / 2);
  return arc(w / 2, h - r, r, r, PI - a1, a1);
}

/** Whelan p. 398: a lying ogee is a bead and a flute joined smoothly, both ends level. */
function lying(w: number, h: number, concaveFirst: boolean): Run {
  const c = w / 2;
  const bump = chordArc(c, lyingSagitta(w, h));
  const dip = flipY(bump);
  const [first, second] = concaveFirst ? [dip, bump] : [bump, dip];
  return [first, translate(second, c, 0)];
}

/** Whelan p. 397: an astragal is a half circle with fillets; soft means curved into them. */
function astragal(d: number, f: number, innerFillet: boolean, soft: boolean): Run {
  const r = d / 2;
  const cx = f + r;
  if (!soft || f <= CONFIG.minSoftFillet) {
    const bead = runEndingWith(f > 0 ? [line([0, 0], [f, 0])] : [], arc(cx, 0, r, r, PI, 0));
    return innerFillet && f > 0 ? [...bead, line([f + d, 0], [f + d + f, 0])] : bead;
  }
  const rho = softBlendRadius(r, f);
  const s = Math.sqrt(r * r + 2 * r * rho) - r;
  const bx = cx - r - s;
  const a0 = Math.atan2(rho, bx - cx);
  const blended: Run = [
    line([0, 0], [bx, 0]),
    arc(bx, rho, rho, rho, -PI / 2, Math.atan2(-rho, cx - bx)),
    arc(cx, 0, r, r, a0, innerFillet ? PI - a0 : 0),
  ];
  if (!innerFillet) return blended;
  const bx2 = cx + r + s;
  return [
    ...blended,
    arc(bx2, rho, rho, rho, Math.atan2(-rho, cx - bx2), -PI / 2),
    line([bx2, 0], [f + d + f, 0]),
  ];
}

/** An element drawn from its edge-side end at (0, 0) to its inner end, before any mirroring. */
function baseShape(e: ProfileElement, prev: Primitive | undefined): Run {
  const w = elementWidth(e);
  const h = e.h;
  const rise = Math.max(h, CONFIG.minDimension);
  const tall = Math.max(h, CONFIG.minChordHeight);
  switch (e.type) {
    case "fillet":
      return [line([0, 0], [w, 0])];
    case "quirk":
      return quirk(e, prev);
    case "bevel":
      return [line([0, 0], [w, h])];
    case "ovolo":
      return [risingConvex(w, rise, e.sweep)];
    case "cove":
      return [risingConcave(0, rise, w, rise, e.sweep)];
    case "ogee":
      if (e.mod === "lying") return lying(w, h, true);
      return [arc(0, h / 2, w / 2, h / 2, -PI / 2, 0), arc(w, h / 2, w / 2, h / 2, PI, PI / 2)];
    case "reverseOgee":
      if (e.mod === "lying") return lying(w, h, false);
      return [risingConvex(w / 2, h / 2, e.sweep), risingConcave(w / 2, h, w / 2, h / 2, e.sweep)];
    case "bead":
      return [chordArc(w, tall)];
    case "flute":
      return [flipY(chordArc(w, tall))];
    case "astragal":
      return astragal(w, Math.max(h, 0), e.innerFillet, e.mod === "soft");
    case "scotia": {
      const rr = Math.max(e.r, 0);
      const a = (w * tall) / (2 * tall + rr);
      return [fallingConcave(a, tall, e.sweep), risingConcave(a, rr, w - a, rr + tall, e.sweep)];
    }
    case "gothicBead": {
      const c = gothicRadius(w, tall);
      return [
        arc(c, 0, c, c, PI, Math.atan2(tall, w / 2 - c)),
        arc(w - c, 0, c, c, Math.atan2(tall, c - w / 2), 0),
      ];
    }
    case "beak": {
      const { a, c } = beakGeometry(w, tall);
      return [
        arc(c, 0, c, c, PI, Math.atan2(tall, a - c)),
        arc(w, tall, w - a, tall, PI, 1.5 * PI),
      ];
    }
  }
}

/**
 * The arc continuing a convex end past the horizontal (Whelan pp. 395–96): clockwise from where
 * `prev` ends until it reaches depth d below that end or its tangent turns vertical.
 */
function continuation(prev: Primitive | undefined, d: number): Primitive | undefined {
  if (prev?.kind !== "arc" || prev.t1 >= prev.t0) return undefined;
  const [ex, ey] = endPoint(prev);
  const cx = prev.cx - ex;
  const cy = prev.cy - ey;
  // INTERPRETATION: next to an elliptical arc, the quirk carries on the ellipse itself.
  const t0 = Math.atan2(-cy / prev.ry, -cx / prev.rx);
  const target = (-d - cy) / prev.ry;
  const tStop = Math.max(target <= -1 ? -PI / 2 : Math.asin(Math.min(1, target)), 0);
  return tStop < t0 - CONFIG.minContinuationRad
    ? arc(cx, cy, prev.rx, prev.ry, t0, tStop)
    : undefined;
}

/**
 * Whelan pp. 395–96: a quirk carries the edge-side arc on below the surface, then returns by a
 * vertical step; beside anything else it is a plain groove.
 */
function quirk(e: ProfileElement, prev: Primitive | undefined): Run {
  const d = Math.max(e.h !== 0 ? e.h : SIXTEENTH, CONFIG.minDimension);
  const b = Math.max(e.w, 0);
  const out: Array<Primitive> = [];
  const cont = continuation(prev, d);
  let [x, y] = cont === undefined ? [0, 0] : endPoint(cont);
  if (cont !== undefined) out.push(cont);
  if (y > -d + CONFIG.eps) {
    out.push(line([x, y], [x, -d]));
    y = -d;
  }
  if (b > CONFIG.eps) {
    out.push(line([x, y], [x + b, y]));
    x += b;
  }
  return runEndingWith(out, line([x, y], [x, 0]));
}

/**
 * An element as one or more analytic primitives in its local frame, from its edge-side end at
 * (0, 0) to its inner end. `prev` is the last primitive of the element on its edge side,
 * translated so it ends at (0, 0), when the two meet with no step; a quirk continues it.
 */
export function elementShape(e: ProfileElement, prev: Primitive | undefined): Run {
  const base = baseShape(e, prev);
  return hasModifier(e, "back") ? mirrorRun(base) : base;
}
