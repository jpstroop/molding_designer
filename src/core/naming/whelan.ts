import { ANGLES } from "../config";
import { CONFIG } from "../config";
import type { ProfileElement } from "../element";
import type { ElementPatch } from "../element";
import type { ElementType } from "../element";
import type { NameModifier } from "../element";
import { gothicMinHeight } from "../element";
import { hasModifier } from "../element";
import { isLyingOgee } from "../element";
import { MODIFIER_CODE } from "../element";
import { SHAPE_MODIFIERS } from "../element";
import { TYPE_INFO } from "../element";
import type { Profile } from "../geometry/build";
import type { EndInfo } from "../geometry/primitives";
import type { Joint } from "./joints";
import { joints } from "./joints";
import { boundsDiagonal } from "../geometry/primitives";
import type { QuirkedBead } from "./quirkedBead";
import { quirkedBead } from "./quirkedBead";

/** How items are joined: a connective only at the last join, or at every join. */
export type Connectives = "last" | "every";

/** Naming options: choices the naming system leaves open for the molding. */
export interface NamingOptions {
  readonly connectives: Connectives;
  readonly grecian: boolean;
  readonly stepMods: boolean;
}

/**
 * The options the designer names every profile with: "with" or "and" at every join,
 * no GRECIAN, and steps named as raised or dropped. The naming tests also use the others.
 */
export const DEFAULT_NAMING_OPTIONS: NamingOptions = {
  connectives: "every",
  grecian: false,
  stepMods: true,
};

/** The code of a profile with nothing in its name: empty, or with nothing cited. */
export const NO_CODE = "none";

/** The name of a profile whose elements are all left out of the name. */
export const NOTHING_CITED = "(nothing cited)";

/** A one-click fix offered with a note. */
export interface Fix {
  readonly label: string;
  readonly patch: ElementPatch;
}

/** A naming note shown on an element or the whole profile. */
export interface NamingNote {
  readonly level: "info" | "warn";
  readonly text: string;
  readonly fix?: Fix;
}

/** The name, code and listing key of a profile, with per-element labels and notes. */
export interface NamingResult {
  readonly name: string;
  readonly code: string;
  /** Whether anything is named: false for an empty profile or one with nothing cited. */
  readonly cited: boolean;
  /** Where the profile falls in Whelan's chapter 11 list. */
  readonly listing: string;
  readonly notes: ReadonlyArray<ReadonlyArray<NamingNote>>;
  /** Each element's name with its derived modifiers. */
  readonly labels: ReadonlyArray<string>;
  /** Each element's code; "(F)" for an implied fillet. */
  readonly codes: ReadonlyArray<string>;
  /** Fillets left out of the name because they are understood. */
  readonly implied: ReadonlyArray<boolean>;
}

/** One element as naming reads it, with what it takes from its neighbors. */
interface Reading {
  readonly k: number;
  readonly joint: Joint;
  readonly implied: boolean;
  readonly asFillet: boolean;
  readonly quirked: QuirkedBead | undefined;
  readonly cited: boolean;
}

/** A reading with its modifiers and the type it is named as. */
interface Named extends Reading {
  readonly mods: ReadonlyArray<NameModifier>;
  readonly type: ElementType;
  /** It pairs with the quirk inward of it as one item (Whelan p. 397). */
  readonly pairsWithInner: boolean;
}

interface Item {
  readonly label: string;
  readonly code: string;
  readonly keys: ReadonlyArray<string>;
  readonly first: Named;
  readonly last: Named;
  readonly size: number;
}

const QUIRK_PARTNERS: ReadonlySet<ElementType> = new Set<ElementType>(["ovolo", "ogee", "bead"]);
const SMOOTH_PAIRS: Readonly<Record<string, ElementType>> = {
  "ovolo cove": "ogee",
  "cove ovolo": "reverseOgee",
};

/** The angle between two directions, in radians, from 0 to π. */
export function angleBetween(a: number, b: number): number {
  const d = Math.abs(a - b) % (2 * Math.PI);
  return d > Math.PI ? 2 * Math.PI - d : d;
}

function nearHorizontal(phi: number): boolean {
  return Math.abs(Math.sin(phi)) < ANGLES.nearHorizontalSine;
}

function isZero(v: number): boolean {
  return Math.abs(v) < CONFIG.eps;
}

/** The notes on an element's own shape: those that change how it is drawn, with a fix. */
function elementNotes(e: ProfileElement): ReadonlyArray<NamingNote> {
  const out: Array<NamingNote> = [];
  if (isLyingOgee(e) && e.h / 2 > e.w / 4 + CONFIG.eps) {
    out.push({
      level: "info",
      text: "Drawn with half-circle humps: a lying ogee can’t be deeper, crest to trough, than half its width.",
      fix: { label: "Set to half the width", patch: { h: e.w / 2 } },
    });
  }
  // Whelan p. 403: a bead is at most a half circle.
  if (e.type === "bead" && e.h > e.w / 2 + CONFIG.tol) {
    out.push({
      level: "warn",
      text: "More than a half circle, so not a BEAD.",
      fix: { label: "Make it a half circle", patch: { h: e.w / 2 } },
    });
  }
  // INTERPRETATION: a gothic bead's arcs meet in a point only when it is taller than half its
  // width; lower, they meet in a dip, and at exactly half they make a plain bead.
  if (e.type === "gothicBead" && e.h < e.w / 2 + CONFIG.tol) {
    out.push({
      level: "warn",
      text: "Not pointed: a gothic bead has to be taller than half its width, or its two arcs don’t meet in a point.",
      fix: {
        label: "Raise it to a point",
        patch: { h: gothicMinHeight(e.w) },
      },
    });
  }
  return out;
}

/**
 * True when an end at a step, with tangent `phi` in walking order, runs straight on along the
 * step's wall: a raised step's wall runs down, a dropped one's up.
 */
export function runsOnFromStep(phi: number, step: number): boolean {
  return angleBetween(phi, step > 0 ? -Math.PI / 2 : Math.PI / 2) < ANGLES.continuation;
}

/** Whether the step at `outer`, outward of `inner`, is named raised or dropped (Whelan p. 395). */
function stepModifier(outer: Joint, inner: Joint): "" | "raised" | "dropped" {
  const st = outer.element.step;
  const edgeEnd = outer.ends.end;
  const innerStart = inner.ends.start;
  // INTERPRETATION: a step that runs straight on from a vertical end isn't named; the modifiers
  // are optional (Whelan p. 395).
  if (runsOnFromStep(edgeEnd.phi, st) || runsOnFromStep(innerStart.phi, st)) return "";
  // Whelan p. 400: a step between two curves that would otherwise join smoothly is implied.
  if (
    edgeEnd.curved &&
    innerStart.curved &&
    nearHorizontal(edgeEnd.phi) &&
    nearHorizontal(innerStart.phi) &&
    angleBetween(edgeEnd.phi, innerStart.phi) < ANGLES.smoothJoin
  ) {
    return "";
  }
  return st > 0 ? "raised" : "dropped";
}

/**
 * True when `outer` and the element `inner` of it join smoothly, with no quirk, step, point or
 * corner between them: Whelan hyphenates their names (p. 400). False when either is missing.
 */
export function joinsSmoothly(outer: Joint | undefined, inner: Joint | undefined): boolean {
  return (
    outer !== undefined &&
    inner !== undefined &&
    outer.element.type !== "quirk" &&
    inner.element.type !== "quirk" &&
    isZero(outer.element.step) &&
    outer.ends.end.curved &&
    inner.ends.start.curved &&
    angleBetween(outer.ends.end.phi, inner.ends.start.phi) < ANGLES.smoothJoin
  );
}

/** True when an end is curved and runs within the smooth-join angle of horizontal. */
export function endsLevel(end: EndInfo): boolean {
  return end.curved && Math.abs(Math.sin(end.phi)) < ANGLES.smoothJoinSine;
}

// Whelan p. 400: a fillet between two curved ends that would join smoothly is understood.
function isImpliedFillet(
  joint: Joint,
  inner: Joint | undefined,
  outer: Joint | undefined,
): boolean {
  const e = joint.element;
  if (e.type !== "fillet" || inner === undefined || outer === undefined) return false;
  if (!isZero(e.step) || !isZero(outer.element.step)) return false;
  const tb = outer.ends.end;
  const ta = inner.ends.start;
  return (
    tb.curved &&
    ta.curved &&
    angleBetween(tb.phi, ta.phi) < ANGLES.smoothJoin &&
    !nearHorizontal(tb.phi)
  );
}

/**
 * The type an element is named as: the partner of a quirked bead, the quirk of a quirked bead
 * outward of it, or its own type as Whelan reads it.
 */
function typeOf(r: Reading, outer: Reading | undefined, pairsWithInner: boolean): ElementType {
  if (r.quirked !== undefined) return r.quirked.partner;
  if (outer?.quirked?.via === "fillet") return "quirk";
  const e = r.joint.element;
  if (r.asFillet) return "fillet";
  // Whelan p. 398: a scotia with level ends is a flute.
  if (e.type === "scotia" && Math.abs(e.r) < CONFIG.tol) return "flute";
  // Whelan p. 396: an astragal without its outer fillet is a bead.
  if (e.type === "astragal" && e.h < CONFIG.tol) return "bead";
  if (e.type === "bead" && e.h < e.w / 2 - CONFIG.tol && pairsWithInner) return "ovolo";
  return e.type;
}

/** A quirked bead's item: the bead itself, or the bead outward of a quirk's narrow bottom. */
function quirkPair(
  a: Named,
  b: Named | undefined,
): { readonly last: Named; readonly quirked: QuirkedBead } | undefined {
  if (a.quirked !== undefined) return { last: a, quirked: a.quirked };
  if (b?.quirked?.via === "fillet") return { last: b, quirked: b.quirked };
  return undefined;
}

/** Names and codes a profile by Whelan's systematic naming (appendix 2, pp. 393–405). */
export function nameProfile(
  elements: ReadonlyArray<ProfileElement>,
  profile: Profile,
  opts: NamingOptions,
): NamingResult {
  if (elements.length === 0) {
    return {
      name: "(empty profile)",
      code: NO_CODE,
      cited: false,
      listing: "",
      notes: [],
      labels: [],
      codes: [],
      implied: [],
    };
  }
  const all = joints(elements, profile);
  const readings = all.map((joint, k): Reading => {
    const e = joint.element;
    const implied = isImpliedFillet(joint, all[k - 1], all[k + 1]);
    return {
      k,
      joint,
      implied,
      // Whelan p. 396: a quirk wider at the bottom than half its rise is coded as a fillet.
      asFillet: e.type === "quirk" && e.w > e.h / 2 + CONFIG.eps,
      quirked: quirkedBead(joint, all[k - 1]),
      cited: !implied && e.cite,
    };
  });
  const raisedInner: ReadonlyArray<NamingNote> = profile.raisedInner
    ? [
        {
          level: "warn",
          text: "The innermost element can’t be raised above the board face; that step is ignored.",
        },
      ]
    : [];
  const notes = elements.map((e, k) =>
    k === 0 ? [...elementNotes(e), ...raisedInner] : elementNotes(e),
  );
  const named = readings.map((r, k): Named => {
    const inner = readings[k - 1];
    const outer = readings[k + 1];
    const e = r.joint.element;
    // Whelan p. 397: the drop beside a quirked bead, or below its quirk's bottom, is the quirk.
    const inQuirk = r.quirked?.via === "drop" || outer?.quirked?.via === "fillet";
    const step =
      inner === undefined || isZero(e.step) || !opts.stepMods || inQuirk
        ? ""
        : stepModifier(r.joint, inner.joint);
    const shape = SHAPE_MODIFIERS.filter((m) => hasModifier(e, m));
    // Whelan p. 397: a quirk paired with a bead short of a half circle makes a QUIRK OVOLO.
    const pairsWithInner =
      inner?.joint.element.type === "quirk" &&
      !inner.asFillet &&
      inner.cited &&
      r.cited &&
      isZero(e.step) &&
      QUIRK_PARTNERS.has(e.type);
    return {
      ...r,
      mods: step === "" ? shape : [step, ...shape],
      type: typeOf(r, outer, pairsWithInner),
      pairsWithInner,
    };
  });
  const words = (l: ReadonlyArray<NameModifier>): string => l.map((m) => m + " ").join("");
  const letters = (l: ReadonlyArray<NameModifier>): string =>
    l.map((m) => MODIFIER_CODE[m]).join("");
  const quirkWord = (q: QuirkedBead | undefined): string => (q?.via === "drop" ? "QUIRK " : "");
  const quirkCode = (q: QuirkedBead | undefined): string => (q?.via === "drop" ? "Q" : "");

  const items: Array<Item> = [];
  let i = 0;
  for (let a = named[0]; a !== undefined; a = named[i]) {
    if (!a.cited) {
      i++;
      continue;
    }
    const b = named[i + 1];
    // Whelan pp. 396–97: a quirked bead is a QUIRK BEAD, or a QUIRK OVOLO short of a half circle.
    const pair = quirkPair(a, b);
    if (pair !== undefined) {
      const { last } = pair;
      const partner = TYPE_INFO[pair.quirked.partner];
      items.push({
        label: words(last.mods) + "QUIRK " + partner.name,
        code: letters(last.mods) + "Q" + partner.code,
        keys: ["QUIRK", partner.name],
        first: a,
        last,
        size: last.joint.size,
      });
      i = last.k + 1;
      continue;
    }
    // Whelan p. 400: a smooth ovolo and cove make an ogee; a smooth cove and ovolo, a reverse ogee.
    const whole =
      b !== undefined && b.cited && joinsSmoothly(b.joint, a.joint)
        ? SMOOTH_PAIRS[`${a.joint.element.type} ${b.joint.element.type}`]
        : undefined;
    if (b !== undefined && whole !== undefined) {
      const t = TYPE_INFO[whole];
      items.push({
        label: words(a.mods) + t.name,
        code: letters(a.mods) + t.code,
        keys: [t.name],
        first: a,
        last: b,
        size: boundsDiagonal(profile.segments.slice(a.k, b.k + 1).flat()),
      });
      i = b.k + 1;
      continue;
    }
    // Whelan p. 397: QUIRK OVOLO, QUIRK OGEE and QUIRK BEAD are single items coded Q plus a letter.
    if (b !== undefined && b.pairsWithInner) {
      const partner = TYPE_INFO[b.type];
      const ej = b.joint.element;
      // Whelan pp. 397–98: an elliptical quirk ovolo or ogee is GRECIAN, still filed as QUIRK.
      const elliptical =
        ej.type !== "bead" && !hasModifier(ej, "lying") && Math.abs(ej.w - ej.h) > CONFIG.tol;
      const word = opts.grecian && elliptical ? "GRECIAN" : "QUIRK";
      items.push({
        label: words(a.mods) + word + " " + words(b.mods) + partner.name,
        code: letters(a.mods) + "Q" + letters(b.mods) + partner.code,
        keys: ["QUIRK", partner.name],
        first: a,
        last: b,
        size: b.joint.size,
      });
      i = b.k + 1;
      continue;
    }
    const t = TYPE_INFO[a.type];
    items.push({
      label: words(a.mods) + t.name,
      code: letters(a.mods) + t.code,
      keys: [t.name],
      first: a,
      last: a,
      size: a.joint.size,
    });
    i++;
  }

  let name = "";
  let code = "";
  items.forEach((it, idx) => {
    const pv = items[idx - 1];
    if (pv !== undefined) {
      if (it.first.k === pv.last.k + 1 && joinsSmoothly(it.first.joint, pv.last.joint)) {
        // Whelan p. 400: smoothly joined curves are hyphenated, in the code too (pp. 226–28).
        name += "-";
        code += "-";
      } else if (opts.connectives === "every" || idx === items.length - 1) {
        // Whelan p. 401: "with" when the next item is smaller, otherwise "and".
        // INTERPRETATION: size is the diagonal of each element's bounding box.
        name += it.size < pv.size - CONFIG.tol ? " with " : " and ";
      } else {
        name += ", ";
      }
    }
    name += it.label;
    code += it.code;
  });
  if (items.length === 0) {
    name = NOTHING_CITED;
    code = NO_CODE;
  }
  return {
    name,
    code,
    cited: items.length > 0,
    listing: items.map((it) => it.keys.join(" › ")).join(" › "),
    notes,
    labels: named.map((r) => words(r.mods) + quirkWord(r.quirked) + TYPE_INFO[r.type].name),
    codes: named.map((r) =>
      r.implied ? "(F)" : letters(r.mods) + quirkCode(r.quirked) + TYPE_INFO[r.type].code,
    ),
    implied: readings.map((r) => r.implied),
  };
}
