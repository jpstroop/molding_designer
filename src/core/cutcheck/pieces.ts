import { CONFIG } from "../config";
import type { Element } from "../element";
import { hasModifier } from "../element";
import { isLyingOgee } from "../element";
import { beakGeometry } from "../geometry/elements";
import { chordGeometry } from "../geometry/elements";
import { elementWidth } from "../geometry/elements";
import { gothicRadius } from "../geometry/elements";
import { lyingSagitta } from "../geometry/elements";
import { softBlendRadius } from "../geometry/elements";

/** Which side of the wood a curve's center lies on: concave needs a round, convex a hollow. */
export type CurveKind = "concave" | "convex";

/** One curved piece of an element, for matching to hollows and rounds. */
export interface CurvePiece {
  readonly kind: CurveKind;
  /** Two-centre approximation of an elliptical arc: its tight and flat radii. */
  readonly tight: number;
  readonly flat: number;
  /** The radius when the arc is circular (within TOL). */
  readonly radius: number | undefined;
  /** Arc extent in degrees. */
  readonly deg: number;
  readonly part: string;
}

/**
 * The classical two-centre construction of a quarter ellipse with semi-axes a and b: the radii
 * of its tight arc and its flat arc (Bickford 2012, ch. 3).
 */
export function twoCentre(a: number, b: number): { readonly tight: number; readonly flat: number } {
  const p = Math.max(a, CONFIG.minDimension);
  const q = Math.max(b, CONFIG.minDimension);
  if (Math.abs(p - q) <= CONFIG.tol) return { tight: (p + q) / 2, flat: (p + q) / 2 };
  const big = Math.max(p, q);
  const small = Math.min(p, q);
  const len = Math.hypot(big, small);
  const ex = ((big - small) * big) / len;
  const ey = small - ((big - small) * small) / len;
  const mx = (big + ex) / 2;
  const my = ey / 2;
  const nx = small / len;
  const ny = big / len;
  return { tight: big - (mx - (my / ny) * nx), flat: small - (my - (mx / nx) * ny) };
}

function quarter(kind: CurveKind, a: number, b: number, part: string): CurvePiece {
  const t = twoCentre(a, b);
  const p = Math.max(a, CONFIG.minDimension);
  const q = Math.max(b, CONFIG.minDimension);
  const circular = Math.abs(p - q) <= CONFIG.tol;
  return {
    kind,
    tight: t.tight,
    flat: t.flat,
    radius: circular ? (p + q) / 2 : undefined,
    deg: 90,
    part,
  };
}

function circle(kind: CurveKind, r: number, deg: number, part: string): CurvePiece {
  return { kind, tight: r, flat: r, radius: r, deg, part };
}

/** The curved pieces of an element, edge side first. */
export function curvePieces(e: Element): ReadonlyArray<CurvePiece> {
  const w = elementWidth(e);
  const h = e.h;
  const tall = Math.max(h, CONFIG.minChordHeight);
  if (isLyingOgee(e)) {
    const g = chordGeometry(w / 2, lyingSagitta(w, h));
    const flute = circle("concave", g.r, g.deg, "Flute half");
    const bead = circle("convex", g.r, g.deg, "Bead half");
    return e.type === "ogee" ? [flute, bead] : [bead, flute];
  }
  switch (e.type) {
    case "fillet":
    case "bevel":
    case "quirk":
      return [];
    case "ovolo":
      return [quarter("convex", w, h, "Ovolo")];
    case "cove":
      return [quarter("concave", w, h, "Cove")];
    case "ogee":
      return [
        quarter("concave", w / 2, h / 2, "Cove half"),
        quarter("convex", w / 2, h / 2, "Ovolo half"),
      ];
    case "reverseOgee":
      return [
        quarter("convex", w / 2, h / 2, "Ovolo half"),
        quarter("concave", w / 2, h / 2, "Cove half"),
      ];
    case "bead": {
      const g = chordGeometry(w, tall);
      return [circle("convex", g.r, g.deg, "Bead")];
    }
    case "flute": {
      const g = chordGeometry(w, tall);
      return [circle("concave", g.r, g.deg, "Flute")];
    }
    case "astragal": {
      const bead = circle("convex", w / 2, 180, "Astragal");
      if (!hasModifier(e, "soft") || h <= CONFIG.minDimension) return [bead];
      return [
        bead,
        circle("concave", softBlendRadius(w / 2, h), CONFIG.softBlendDeg, "Soft blend"),
      ];
    }
    case "scotia": {
      const rr = Math.max(e.r, 0);
      const a = (w * tall) / (2 * tall + rr);
      const t1 = twoCentre(a, tall);
      const t2 = twoCentre(w - a, rr + tall);
      return [
        {
          kind: "concave",
          tight: Math.min(t1.tight, t2.tight),
          flat: Math.max(t1.flat, t2.flat),
          radius: undefined,
          deg: 180,
          part: "Scotia",
        },
      ];
    }
    case "gothicBead": {
      const c = gothicRadius(w, tall);
      const deg = ((Math.PI - Math.atan2(tall, w / 2 - c)) * 180) / Math.PI;
      return [circle("convex", c, deg, "Left arc"), circle("convex", c, deg, "Right arc")];
    }
    case "beak": {
      const { a, c } = beakGeometry(w, tall);
      const deg = ((Math.PI - Math.atan2(tall, a - c)) * 180) / Math.PI;
      return [
        circle("convex", c, deg, "Convex arc"),
        quarter("concave", w - a, tall, "Concave arc"),
      ];
    }
  }
}
