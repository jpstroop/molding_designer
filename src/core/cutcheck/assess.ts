import { CONFIG } from "../config";
import type { Element } from "../element";
import { elementShape } from "../geometry/elements";
import type { Wall } from "../geometry/build";
import { backtrack } from "../geometry/primitives";
import { frac } from "../units";
import { radiusLabel } from "../units";
import type { Kit } from "./kit";
import { hrRadius } from "./kit";
import type { CurveKind } from "./pieces";
import type { CurvePiece } from "./pieces";
import { curvePieces } from "./pieces";

/** A cut-check level, worst last. */
export type CutLevel = "ok" | "warn" | "err";

/** An offer to reshape a curve into a true circle of radius r. */
export interface Snap {
  readonly r: number;
  readonly label: string;
}

/** One cut-check note. */
export interface CutNote {
  readonly level: CutLevel;
  readonly text: string;
  readonly snap?: Snap;
}

/** The cut check of one element. */
export interface ElementCheck {
  readonly level: CutLevel;
  readonly notes: ReadonlyArray<CutNote>;
  readonly tools: ReadonlyArray<string>;
}

/** The cut check of a whole profile. */
export interface CutCheck {
  readonly elements: ReadonlyArray<ElementCheck>;
  readonly global: ReadonlyArray<CutNote>;
  /** Every plane used, sorted: hollows, rounds, beading planes, then the rest. */
  readonly tools: ReadonlyArray<string>;
}

interface Plane {
  readonly n: number;
  readonly r: number;
}

const RABBETS = "Rabbets & chamfers";
const SNIPES = "Snipes bill";
const BENCH = "Bench or block plane";

function planeName(kind: CurveKind, p: Plane): string {
  return (kind === "concave" ? "Round" : "Hollow") + ` #${p.n}`;
}

/** Hollows and rounds the kit holds, smallest first, with the lookups the rules need. */
class Planes {
  readonly list: ReadonlyArray<Plane>;

  constructor(numbers: ReadonlyArray<number>) {
    this.list = [...numbers].sort((a, b) => a - b).map((n) => ({ n, r: hrRadius(n) }));
  }

  /** The plane whose radius matches r within TOL, nearest first. */
  exact(r: number): Plane | undefined {
    let best: Plane | undefined;
    for (const p of this.list) {
      if (
        Math.abs(p.r - r) <= CONFIG.tol &&
        (best === undefined || Math.abs(p.r - r) < Math.abs(best.r - r))
      ) {
        best = p;
      }
    }
    return best;
  }

  /** The largest plane no bigger than r (within TOL). */
  below(r: number): Plane | undefined {
    let best: Plane | undefined;
    for (const p of this.list) if (p.r <= r + CONFIG.tol) best = p;
    return best;
  }

  /** The smallest plane no smaller than r (within TOL). */
  above(r: number): Plane | undefined {
    return this.list.find((p) => p.r >= r - CONFIG.tol);
  }

  /**
   * The nearest plane of a non-empty kit; ties go to the size that fits: smaller for rounds,
   * larger for hollows.
   */
  nearest(r: number, kind: CurveKind): Plane {
    let best = this.list[0] as Plane;
    for (const p of this.list) {
      const d = Math.abs(p.r - r);
      const bd = Math.abs(best.r - r);
      if (
        d < bd - CONFIG.eps ||
        (Math.abs(d - bd) <= CONFIG.eps && kind === "convex" && p.r > best.r)
      ) {
        best = p;
      }
    }
    return best;
  }
}

/** Collects notes and tools for one element. */
class Sheet {
  readonly notes: Array<CutNote> = [];
  readonly tools: Array<string> = [];

  add(level: CutLevel, text: string, snap?: Snap): void {
    this.notes.push(snap === undefined ? { level, text } : { level, text, snap });
  }

  use(tool: string): void {
    if (!this.tools.includes(tool)) this.tools.push(tool);
  }
}

function snapOffer(p: Plane): Snap {
  return { r: p.r, label: `Snap to #${p.n}` };
}

function checkConcave(pc: CurvePiece, planes: Planes, sheet: Sheet): void {
  const label = pc.part + ": ";
  const smallest = planes.list[0] as Plane;
  if (pc.radius !== undefined) {
    // Rule 1. Reasoned; a hollow cuts only the circumference of a circle (Bickford 2011).
    const m = planes.exact(pc.radius);
    if (m !== undefined) {
      sheet.add("ok", label + planeName("concave", m) + ` (${radiusLabel(m.r)}).`);
      sheet.use(planeName("concave", m));
      return;
    }
    const b = planes.below(pc.radius);
    const snap =
      pc.part === "Soft blend" ? undefined : snapOffer(planes.nearest(pc.radius, "concave"));
    if (b !== undefined) {
      sheet.add(
        "warn",
        label +
          `${radiusLabel(pc.radius)} isn't a standard round. Round #${b.n} (${radiusLabel(b.r)}) fits inside it and can be worked across it, but leaves a different curve.`,
        snap,
      );
      sheet.use(planeName("concave", b));
    } else {
      sheet.add(
        "err",
        label +
          `${radiusLabel(pc.radius)} is tighter than the smallest round (#${smallest.n}, ${radiusLabel(smallest.r)}).`,
        snap,
      );
    }
    return;
  }
  // Rule 3: two-centre approximation of an elliptical arc (Bickford 2012, ch. 3).
  const bt = planes.below(pc.tight);
  const bf = planes.below(pc.flat);
  const arcs = `elliptical; as two arcs about ${radiusLabel(pc.tight)} and ${radiusLabel(pc.flat)}`;
  if (bt === undefined) {
    sheet.add(
      "err",
      label +
        arcs +
        `. The tight end is smaller than the smallest round (#${smallest.n}, ${radiusLabel(smallest.r)}).`,
    );
    return;
  }
  const second = bf !== undefined && bf.n !== bt.n ? bf : undefined;
  sheet.add(
    "ok",
    label +
      arcs +
      `: round #${bt.n} for the tight end` +
      (second ? `, #${second.n} for the flat end.` : "."),
  );
  sheet.use(planeName("concave", bt));
  if (second) sheet.use(planeName("concave", second));
}

function checkConvex(pc: CurvePiece, planes: Planes, sheet: Sheet): void {
  const label = pc.part + ": ";
  if (pc.radius !== undefined) {
    // Rule 2. Reasoned.
    const m = planes.exact(pc.radius);
    if (m !== undefined) {
      sheet.add("ok", label + planeName("convex", m) + ` (${radiusLabel(m.r)}).`);
      sheet.use(planeName("convex", m));
      return;
    }
    const a = planes.above(pc.radius);
    const snap = snapOffer(planes.nearest(pc.radius, "convex"));
    if (a !== undefined) {
      sheet.add(
        "warn",
        label +
          `${radiusLabel(pc.radius)} isn't a standard hollow. Hollow #${a.n} (${radiusLabel(a.r)}) can round it over, but not as a true ${radiusLabel(pc.radius)} arc.`,
        snap,
      );
      sheet.use(planeName("convex", a));
    } else {
      sheet.add(
        "warn",
        label +
          `${radiusLabel(pc.radius)} is flatter than the largest hollow; fair it with a bench or block plane.`,
        snap,
      );
      sheet.use(BENCH);
    }
    return;
  }
  // Rule 3: convex elliptical arcs need hollows no smaller than each radius.
  const at = planes.above(pc.tight);
  const af = planes.above(pc.flat);
  const arcs = `elliptical; as two arcs about ${radiusLabel(pc.tight)} and ${radiusLabel(pc.flat)}`;
  if (af !== undefined) {
    const tightPlane = at as Plane;
    sheet.add(
      "ok",
      label +
        arcs +
        `: hollow #${tightPlane.n} for the tight end` +
        (af.n !== tightPlane.n ? `, #${af.n} for the flat end.` : "."),
    );
    sheet.use(planeName("convex", tightPlane));
    if (af.n !== tightPlane.n) sheet.use(planeName("convex", af));
    return;
  }
  sheet.add(
    "warn",
    label +
      arcs +
      ". The flat end is flatter than the largest hollow; fair it with a bench or block plane.",
  );
  if (at !== undefined) sheet.use(planeName("convex", at));
  sheet.use(BENCH);
}

/** Rules 5 and 6: a bead or astragal. Returns whether a side-bead plane cut its main arc. */
function checkBead(
  e: Element,
  k: number,
  els: ReadonlyArray<Element>,
  kit: Kit,
  sheet: Sheet,
): boolean {
  const snipes = kit.snipes !== "none";
  const main = curvePieces(e)[0] as CurvePiece;
  const diameter = 2 * (main.radius as number);
  const atEdge = k === els.length - 1;
  // A side-bead plane cuts a bead at the edge with its quirk inside it (Hack 1999; Pavlak 2025).
  // An astragal's fillets stand on either side of its bead, so it needs an astragal plane.
  let plane: number | undefined;
  if (e.type === "bead")
    for (const bd of kit.beads) if (Math.abs(bd - diameter) <= CONFIG.tol) plane = bd;
  let usedPlane = false;
  if (plane !== undefined && atEdge) {
    // Rule 5: Anderson 2015; reasoned (the fence rides the board edge).
    usedPlane = true;
    sheet.add(
      "ok",
      `Side-bead plane ${frac(plane)}: cuts the bead and its quirk in one run, fence on the board edge. Without one, a snipes bill and hollows.`,
    );
    sheet.use(`Beading plane ${frac(plane)}`);
  } else if (plane !== undefined) {
    sheet.add(
      "warn",
      `A ${frac(plane)} side-bead plane rides its fence on the board edge, so it can only cut a bead at the edge. Here it is snipes bill and hollow.`,
    );
  }
  if (!usedPlane) {
    // Rule 6: snipes bills and hollows reach about 150° of a bead (Bickford 2010).
    if (main.deg > CONFIG.beadReachDeg + 1) {
      sheet.add(
        "warn",
        `About ${Math.round(main.deg)}° of arc. A snipes bill and hollows reach roughly 150° of a bead, so expect it a little flattened. ` +
          (e.type === "astragal"
            ? "A full one needs an astragal plane."
            : atEdge
              ? `A full one needs a ${frac(diameter)} side-bead plane.`
              : "A full one away from the edge needs a dedicated plane (center bead or astragal)."),
      );
    }
    if (snipes) sheet.use(SNIPES);
    else {
      sheet.add(
        "err",
        "A bead away from the edge, or one without a matching beading plane, is set in with a snipes bill first, and there isn't one.",
      );
    }
  }
  if (e.type === "astragal" && e.h > 0) {
    if (kit.rabbets) sheet.use(RABBETS);
    else if (!snipes)
      sheet.add("err", "The astragal’s fillets need a rabbet plane, saw or snipes bill.");
  }
  return usedPlane;
}

function checkElement(
  e: Element,
  k: number,
  els: ReadonlyArray<Element>,
  kit: Kit,
  planes: Planes,
  walls: ReadonlyArray<Wall>,
): ElementCheck {
  const sheet = new Sheet();
  const snipes = kit.snipes !== "none";
  const t = e.type;
  if (backtrack(elementShape(e, undefined)) > CONFIG.undercutIn) {
    // Rule 10. Reasoned; Whelan p. 399: planes working the face can't undercut.
    sheet.add(
      "err",
      "Undercut: the surface curls back under itself. Hollows, rounds, snipes bills and side-bead planes all cut from above, so no plane can reach it.",
    );
  } else if (t === "fillet" || t === "bevel") {
    // Rule 8 (Bickford 2010; the 1/8″ threshold is reasoned).
    if (kit.rabbets) {
      sheet.add(
        "ok",
        (t === "fillet" ? "Flat fillet" : "Bevel") + ": rabbet plane, bench plane or saw.",
      );
      sheet.use(RABBETS);
    } else if (t === "fillet" && snipes && e.w <= CONFIG.narrowFilletIn + CONFIG.tol) {
      sheet.add(
        "warn",
        "Narrow fillet: a snipes bill can define it, but a rabbet plane or saw is the normal tool. Hollows and rounds cannot make a flat.",
      );
      sheet.use(SNIPES);
    } else {
      sheet.add(
        "err",
        (t === "fillet" ? "Fillets" : "Bevels") +
          " need a rabbet plane, bench plane or saw; hollows and rounds cannot make a flat.",
      );
    }
  } else if (t === "quirk") {
    // Rule 7 (Bickford 2010).
    if (snipes) {
      sheet.add("ok", "Quirk: set in with a snipes bill.");
      sheet.use(SNIPES);
    } else sheet.add("err", "Quirks are set in with a snipes bill, and there is none in the kit.");
  } else {
    const beadPlane = (t === "bead" || t === "astragal") && checkBead(e, k, els, kit, sheet);
    curvePieces(e).forEach((pc, pi) => {
      if (beadPlane && pi === 0) return;
      if (planes.list.length === 0)
        sheet.add("err", pc.part + ": no hollows and rounds in the kit.");
      else if (pc.kind === "concave") checkConcave(pc, planes, sheet);
      else checkConvex(pc, planes, sheet);
    });
  }
  for (const w of walls) {
    if (w.k !== k) continue;
    const tall = frac(Math.abs(w.y2 - w.y1));
    // Rule 9 (Bickford 2010, 2011).
    // INTERPRETATION: a rabbet plane sets in walls wherever the kit has one; snipes bills only without it.
    if (kit.rabbets) {
      sheet.add("ok", `Vertical wall ${tall}: set in with a rabbet plane.`);
      sheet.use(RABBETS);
    } else if (snipes) {
      sheet.add("ok", `Vertical wall ${tall}: set in with a snipes bill.`);
      sheet.use(SNIPES);
    } else {
      sheet.add(
        "err",
        `The ${tall} vertical wall here needs a rabbet plane or a snipes bill to set it in.`,
      );
    }
  }
  return { level: worst(sheet.notes), notes: sheet.notes, tools: sheet.tools };
}

function worst(notes: ReadonlyArray<CutNote>): CutLevel {
  if (notes.some((i) => i.level === "err")) return "err";
  return notes.some((i) => i.level === "warn") ? "warn" : "ok";
}

function toolKey(s: string): string {
  const m = /#(\d+)/.exec(s);
  const group = s.startsWith("Hollow")
    ? "1"
    : s.startsWith("Round")
      ? "2"
      : s.startsWith("Beading")
        ? "3"
        : "4";
  return group + (m?.[1] !== undefined ? String(100 + Number(m[1])) : s);
}

/** Checks every element against the kit. */
export function assess(
  els: ReadonlyArray<Element>,
  kit: Kit,
  walls: ReadonlyArray<Wall>,
): CutCheck {
  const planes = new Planes(kit.hr);
  const checks = els.map((e, k) => checkElement(e, k, els, kit, planes, walls));
  // Rule 7: a quirk beside an edge bead cut by a bead plane is covered by that plane.
  const covered = new Set<number>();
  els.forEach((e, k) => {
    const inner = els[k - 1];
    const check = checks[k] as ElementCheck;
    if (
      (e.type === "bead" || e.type === "astragal") &&
      inner?.type === "quirk" &&
      check.tools.some((t) => t.startsWith("Beading plane"))
    ) {
      covered.add(k - 1);
    }
  });
  const elements = checks.map((c, k): ElementCheck =>
    covered.has(k)
      ? {
          level: "ok",
          notes: [{ level: "ok", text: "Quirk: cut by the beading plane along with its bead." }],
          tools: [],
        }
      : c,
  );
  const global: Array<CutNote> = [];
  const up = walls.some((w) => w.y2 > w.y1 + CONFIG.eps);
  const down = walls.some((w) => w.y2 < w.y1 - CONFIG.eps);
  if (up && down && !kit.rabbets && kit.snipes === "one") {
    // Rule 9: snipes bills come in pairs for work facing both ways (Bickford 2011).
    global.push({
      level: "warn",
      text: "Walls face both ways. A single snipes bill would have to run against the grain for one of them; that is why they come in pairs.",
    });
  }
  const tools = [...new Set(elements.flatMap((c) => c.tools))].sort((a, b) =>
    toolKey(a) < toolKey(b) ? -1 : 1,
  );
  return { elements, global, tools };
}
