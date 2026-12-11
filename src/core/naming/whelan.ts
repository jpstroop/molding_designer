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

interface Item {
  readonly label: string;
  readonly code: string;
  readonly keys: ReadonlyArray<string>;
  readonly first: number;
  readonly last: number;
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

/** Whether the step at element k (k ≥ 1) is named raised or dropped (Whelan p. 395). */
function stepModifier(
  k: number,
  elements: ReadonlyArray<ProfileElement>,
  profile: Profile,
): "" | "raised" | "dropped" {
  const st = (elements[k] as ProfileElement).step;
  const edgeEnd = (profile.ends[k] as Profile["ends"][number]).end;
  const innerStart = (profile.ends[k - 1] as Profile["ends"][number]).start;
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
 * True when element k (k ≥ 1) and the element inward of it join smoothly, with no quirk, step,
 * point or corner between them: Whelan hyphenates their names (p. 400).
 */
export function joinsSmoothly(
  elements: ReadonlyArray<ProfileElement>,
  profile: Profile,
  k: number,
): boolean {
  const outer = elements[k] as ProfileElement;
  const inner = elements[k - 1] as ProfileElement;
  const outerEnd = (profile.ends[k] as Profile["ends"][number]).end;
  const innerStart = (profile.ends[k - 1] as Profile["ends"][number]).start;
  return (
    outer.type !== "quirk" &&
    inner.type !== "quirk" &&
    isZero(outer.step) &&
    outerEnd.curved &&
    innerStart.curved &&
    angleBetween(outerEnd.phi, innerStart.phi) < ANGLES.smoothJoin
  );
}

/** True when an end is curved and runs within the smooth-join angle of horizontal. */
export function endsLevel(end: Profile["ends"][number]["end"]): boolean {
  return end.curved && Math.abs(Math.sin(end.phi)) < ANGLES.smoothJoinSine;
}

// Whelan p. 400: a fillet between two curved ends that would join smoothly is understood.
function isImpliedFillet(
  k: number,
  elements: ReadonlyArray<ProfileElement>,
  profile: Profile,
): boolean {
  const e = elements[k] as ProfileElement;
  const outer = elements[k + 1];
  if (e.type !== "fillet" || k === 0 || outer === undefined) return false;
  if (!isZero(e.step) || !isZero(outer.step)) return false;
  const tb = (profile.ends[k + 1] as Profile["ends"][number]).end;
  const ta = (profile.ends[k - 1] as Profile["ends"][number]).start;
  return (
    tb.curved &&
    ta.curved &&
    angleBetween(tb.phi, ta.phi) < ANGLES.smoothJoin &&
    !nearHorizontal(tb.phi)
  );
}

/** Names and codes a profile by Whelan's systematic naming (appendix 2, pp. 393–405). */
export function nameProfile(
  elements: ReadonlyArray<ProfileElement>,
  profile: Profile,
  opts: NamingOptions,
): NamingResult {
  const n = elements.length;
  if (n === 0) {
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
  const sizes = profile.segments.map(boundsDiagonal);
  const implied = elements.map((_, k) => isImpliedFillet(k, elements, profile));
  // Whelan p. 396: a quirk wider at the bottom than half its rise is coded as a fillet.
  const asFillet = elements.map((e) => e.type === "quirk" && e.w > e.h / 2 + CONFIG.eps);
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
  const quirked = elements.map((_, k) => quirkedBead(k, elements, profile));
  // Whelan p. 397: the drop beside a quirked bead, or below its quirk's bottom, is the quirk.
  const inQuirk = (k: number): boolean =>
    quirked[k]?.via === "drop" || quirked[k + 1]?.via === "fillet";
  const stepMod = elements.map((e, k): "" | "raised" | "dropped" =>
    k === 0 || isZero(e.step) || !opts.stepMods || inQuirk(k)
      ? ""
      : stepModifier(k, elements, profile),
  );

  const mods = (k: number): ReadonlyArray<NameModifier> => {
    const sm = stepMod[k] as "" | "raised" | "dropped";
    const shape = SHAPE_MODIFIERS.filter((m) => hasModifier(elements[k] as ProfileElement, m));
    return sm === "" ? shape : [sm, ...shape];
  };
  const words = (l: ReadonlyArray<NameModifier>): string => l.map((m) => m + " ").join("");
  const letters = (l: ReadonlyArray<NameModifier>): string =>
    l.map((m) => MODIFIER_CODE[m]).join("");
  const cited = (k: number): boolean => implied[k] !== true && (elements[k] as ProfileElement).cite;
  // Whelan p. 397: a quirk paired with a bead short of a half circle makes a QUIRK OVOLO.
  const pairsWithQuirk = (k: number): boolean => {
    const inner = elements[k - 1];
    return (
      inner?.type === "quirk" &&
      asFillet[k - 1] !== true &&
      cited(k - 1) &&
      cited(k) &&
      isZero((elements[k] as ProfileElement).step) &&
      QUIRK_PARTNERS.has((elements[k] as ProfileElement).type)
    );
  };
  const typeOf = (k: number): ElementType => {
    const q = quirked[k];
    if (q !== undefined) return q.partner;
    if (quirked[k + 1]?.via === "fillet") return "quirk";
    const e = elements[k] as ProfileElement;
    if (asFillet[k] === true) return "fillet";
    // Whelan p. 398: a scotia with level ends is a flute.
    if (e.type === "scotia" && Math.abs(e.r) < CONFIG.tol) return "flute";
    // Whelan p. 396: an astragal without its outer fillet is a bead.
    if (e.type === "astragal" && e.h < CONFIG.tol) return "bead";
    if (e.type === "bead" && e.h < e.w / 2 - CONFIG.tol && pairsWithQuirk(k)) return "ovolo";
    return e.type;
  };
  const quirkWord = (q: QuirkedBead | undefined): string => (q?.via === "drop" ? "QUIRK " : "");
  const quirkCode = (q: QuirkedBead | undefined): string => (q?.via === "drop" ? "Q" : "");

  const items: Array<Item> = [];
  let i = 0;
  while (i < n) {
    if (!cited(i)) {
      i++;
      continue;
    }
    const e = elements[i] as ProfileElement;
    const j = i + 1;
    const ej = elements[j];
    const q = quirked[i];
    const qj = quirked[j];
    // Whelan pp. 396–97: a quirked bead is a QUIRK BEAD, or a QUIRK OVOLO short of a half circle.
    const pair = q ?? (qj?.via === "fillet" ? qj : undefined);
    if (pair !== undefined) {
      const last = q === undefined ? j : i;
      const partner = TYPE_INFO[pair.partner];
      items.push({
        label: words(mods(last)) + "QUIRK " + partner.name,
        code: letters(mods(last)) + "Q" + partner.code,
        keys: ["QUIRK", partner.name],
        first: i,
        last,
        size: sizes[last] as number,
      });
      i = last + 1;
      continue;
    }
    // Whelan p. 400: a smooth ovolo and cove make an ogee; a smooth cove and ovolo, a reverse ogee.
    const whole =
      ej !== undefined && cited(j) && joinsSmoothly(elements, profile, j)
        ? SMOOTH_PAIRS[`${e.type} ${ej.type}`]
        : undefined;
    if (whole !== undefined) {
      const t = TYPE_INFO[whole];
      items.push({
        label: words(mods(i)) + t.name,
        code: letters(mods(i)) + t.code,
        keys: [t.name],
        first: i,
        last: j,
        size: boundsDiagonal(profile.segments.slice(i, j + 1).flat()),
      });
      i = j + 1;
      continue;
    }
    // Whelan p. 397: QUIRK OVOLO, QUIRK OGEE and QUIRK BEAD are single items coded Q plus a letter.
    if (ej !== undefined && pairsWithQuirk(j)) {
      const partner = TYPE_INFO[typeOf(j)];
      // Whelan pp. 397–98: an elliptical quirk ovolo or ogee is GRECIAN, still filed as QUIRK.
      const elliptical =
        ej.type !== "bead" && !hasModifier(ej, "lying") && Math.abs(ej.w - ej.h) > CONFIG.tol;
      const word = opts.grecian && elliptical ? "GRECIAN" : "QUIRK";
      items.push({
        label: words(mods(i)) + word + " " + words(mods(j)) + partner.name,
        code: letters(mods(i)) + "Q" + letters(mods(j)) + partner.code,
        keys: ["QUIRK", partner.name],
        first: i,
        last: j,
        size: sizes[j] as number,
      });
      i = j + 1;
      continue;
    }
    const t = TYPE_INFO[typeOf(i)];
    items.push({
      label: words(mods(i)) + t.name,
      code: letters(mods(i)) + t.code,
      keys: [t.name],
      first: i,
      last: i,
      size: sizes[i] as number,
    });
    i++;
  }

  let name = "";
  let code = "";
  items.forEach((it, idx) => {
    const pv = items[idx - 1];
    if (pv !== undefined) {
      if (it.first === pv.last + 1 && joinsSmoothly(elements, profile, it.first)) {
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
    labels: elements.map(
      (_, k) => words(mods(k)) + quirkWord(quirked[k]) + TYPE_INFO[typeOf(k)].name,
    ),
    codes: elements.map((_, k) =>
      implied[k] === true
        ? "(F)"
        : letters(mods(k)) + quirkCode(quirked[k]) + TYPE_INFO[typeOf(k)].code,
    ),
    implied,
  };
}
