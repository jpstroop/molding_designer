import { CONFIG } from "../config";
import type { Element } from "../element";
import { hasModifier } from "../element";
import { SIXTEENTH } from "../units";
import type { Primitive } from "./primitives";
import { arc } from "./primitives";
import { endPoint } from "./primitives";
import { flipY } from "./primitives";
import { line } from "./primitives";
import { mirrorRun } from "./primitives";
import { translate } from "./primitives";

const PI = Math.PI;

/** Radius and arc extent (degrees) of a circular arc with chord w and sagitta h. */
export function chordGeometry(w: number, h: number): { readonly r: number; readonly deg: number } {
  const r = ((w * w) / 4 + h * h) / (2 * h);
  return { r, deg: (2 * Math.atan2(w / 2, r - h) * 180) / PI };
}

/** Sagitta of each hump of a lying ogee of width w and crest-to-trough h. */
export function lyingSagitta(w: number, h: number): number {
  return Math.min(Math.max(h / 2, CONFIG.minLyingSagitta), w / 4);
}

/** Radius of a soft astragal's blends, for bead radius r and fillet width f. */
export function softBlendRadius(r: number, f: number): number {
  return Math.min(CONFIG.softRhoMax * r, (CONFIG.softRhoRoom * (f * f + 2 * f * r)) / (2 * r));
}

/** Where a beak's convex arc meets its concave arc, and the convex arc's radius. */
export function beakGeometry(w: number, h: number): { readonly a: number; readonly c: number } {
  const a = CONFIG.beakSplit * w;
  return { a, c: (a * a + h * h) / (2 * a) };
}

/** Radius of a gothic bead's two arcs. */
export function gothicRadius(w: number, h: number): number {
  return ((w * w) / 4 + h * h) / w;
}

/** The fallback width of an element: its own, or 1/16″ if zero, never below the minimum. */
export function elementWidth(e: Element): number {
  return Math.max(e.w !== 0 ? e.w : SIXTEENTH, CONFIG.minDimension);
}

function chordArc(w: number, h: number): Primitive {
  const r = ((w * w) / 4 + h * h) / (2 * h);
  const a1 = Math.atan2(r - h, w / 2);
  return arc(w / 2, h - r, r, r, PI - a1, a1);
}

// Whelan p. 398: a lying ogee is a bead and a flute joined smoothly, both ends level.
function lying(w: number, h: number, concaveFirst: boolean): ReadonlyArray<Primitive> {
  const c = w / 2;
  const bump = chordArc(c, lyingSagitta(w, h));
  const dip = flipY(bump);
  const [first, second] = concaveFirst ? [dip, bump] : [bump, dip];
  return [first, translate(second, c, 0)];
}

// Whelan p. 397: an astragal is a half circle with fillets; soft means curved into them.
function astragal(d: number, f: number, fi: boolean, soft: boolean): ReadonlyArray<Primitive> {
  const r = d / 2;
  const cx = f + r;
  if (!soft || f <= CONFIG.minSoftFillet) {
    const out: Array<Primitive> = [];
    if (f > 0) out.push(line([0, 0], [f, 0]));
    out.push(arc(cx, 0, r, r, PI, 0));
    if (fi && f > 0) out.push(line([f + d, 0], [f + d + f, 0]));
    return out;
  }
  const rho = softBlendRadius(r, f);
  const s = Math.sqrt(r * r + 2 * r * rho) - r;
  const bx = cx - r - s;
  const a0 = Math.atan2(rho, bx - cx);
  const out: Array<Primitive> = [
    line([0, 0], [bx, 0]),
    arc(bx, rho, rho, rho, -PI / 2, Math.atan2(-rho, cx - bx)),
    arc(cx, 0, r, r, a0, fi ? PI - a0 : 0),
  ];
  if (fi) {
    const bx2 = cx + r + s;
    out.push(arc(bx2, rho, rho, rho, Math.atan2(-rho, cx - bx2), -PI / 2));
    out.push(line([bx2, 0], [f + d + f, 0]));
  }
  return out;
}

/** An element drawn from its edge-side end at (0, 0) to its inner end, before any mirroring. */
function baseShape(e: Element, prev: Primitive | undefined): ReadonlyArray<Primitive> {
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
      return [arc(w, 0, w, rise, PI, PI / 2)];
    case "cove":
      return [arc(0, rise, w, rise, -PI / 2, 0)];
    case "ogee":
      if (e.mod === "lying") return lying(w, h, true);
      return [arc(0, h / 2, w / 2, h / 2, -PI / 2, 0), arc(w, h / 2, w / 2, h / 2, PI, PI / 2)];
    case "reverseOgee":
      if (e.mod === "lying") return lying(w, h, false);
      return [arc(w / 2, 0, w / 2, h / 2, PI, PI / 2), arc(w / 2, h, w / 2, h / 2, -PI / 2, 0)];
    case "bead":
      return [chordArc(w, tall)];
    case "flute":
      return [flipY(chordArc(w, tall))];
    case "astragal":
      return astragal(w, Math.max(h, 0), e.fi, e.mod === "soft");
    case "scotia": {
      const rr = Math.max(e.r, 0);
      const a = (w * tall) / (2 * tall + rr);
      return [arc(a, 0, a, tall, PI, 1.5 * PI), arc(a, rr, w - a, rr + tall, -PI / 2, 0)];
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
  // INTERPRETATION: next to an elliptical arc, the quirk carries on the ellipse itself; the
  // prototype carried on its osculating circle.
  const t0 = Math.atan2(-cy / prev.ry, -cx / prev.rx);
  const target = (-d - cy) / prev.ry;
  const tStop = Math.max(target <= -1 ? -PI / 2 : Math.asin(Math.min(1, target)), 0);
  return tStop < t0 - 1e-6 ? arc(cx, cy, prev.rx, prev.ry, t0, tStop) : undefined;
}

// Whelan pp. 395–96: a quirk carries the edge-side arc on below the surface, then returns by a
// vertical step; beside anything else it is a plain groove.
function quirk(e: Element, prev: Primitive | undefined): ReadonlyArray<Primitive> {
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
  out.push(line([x, y], [x, 0]));
  return out;
}

/**
 * An element as analytic primitives (never none) in its local frame, from its edge-side end at (0, 0) to its
 * inner end. `prev` is the last primitive of the element on its edge side, translated so it ends
 * at (0, 0), when the two meet with no step; a quirk continues it.
 */
export function elementShape(e: Element, prev: Primitive | undefined): ReadonlyArray<Primitive> {
  const base = baseShape(e, prev);
  return hasModifier(e, "back") ? mirrorRun(base) : base;
}
