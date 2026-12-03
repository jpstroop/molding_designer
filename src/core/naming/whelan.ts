import { CONFIG } from "../config";
import type { Element } from "../element";
import type { ElementPatch } from "../element";
import type { ElementType } from "../element";
import type { NameModifier } from "../element";
import { gothicMinHeight } from "../element";
import { hasModifier } from "../element";
import { isCitable } from "../element";
import { isLyingOgee } from "../element";
import { MODIFIER_CODE } from "../element";
import { SHAPE_MODIFIERS } from "../element";
import { TYPE_INFO } from "../element";
import type { Profile } from "../geometry/build";
import { boundsDiagonal } from "../geometry/primitives";
import { quirkedBeadNote } from "./quirkedBead";
import { frac } from "../units";
import { SIXTEENTH } from "../units";

/** How items are joined: a connective only at the last join, or at every join. */
export type Connectives = "last" | "every";

/** Naming options: choices the naming system leaves open for the moulding. */
export interface NamingOptions {
  readonly connectives: Connectives;
  readonly grecian: boolean;
  readonly stepMods: boolean;
}

/**
 * The options the designer names every profile with: "with" or "and" at every join,
 * no GRECIAN, and steps named as raised or dropped. The others stay for the comparison with the
 * prototype.
 */
export const DEFAULT_NAMING_OPTIONS: NamingOptions = {
  connectives: "every",
  grecian: false,
  stepMods: true,
};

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

const DEG = Math.PI / 180;
const QUIRK_PARTNERS: ReadonlySet<ElementType> = new Set<ElementType>(["ovolo", "ogee", "bead"]);

/** The angle between two directions, in radians, from 0 to π. */
export function angleBetween(a: number, b: number): number {
  const d = Math.abs(a - b) % (2 * Math.PI);
  return d > Math.PI ? 2 * Math.PI - d : d;
}

function nearHorizontal(phi: number): boolean {
  return Math.abs(Math.sin(phi)) < Math.sin(CONFIG.nearHorizontalDeg * DEG);
}

function page(p: string): string {
  return ` (Whelan, p. ${p})`;
}

function isZero(v: number): boolean {
  return Math.abs(v) < CONFIG.eps;
}

function elementNotes(
  e: Element,
  k: number,
  els: ReadonlyArray<Element>,
  b: Profile,
  implied: boolean,
): ReadonlyArray<NamingNote> {
  const n = els.length;
  const out: Array<NamingNote> = [];
  if (implied) {
    // Whelan p. 400: an implied fillet isn't cited.
    out.push({
      level: "info",
      text: `Not cited: a fillet is understood between two elements that would otherwise join smoothly${page("400")}.`,
    });
  }
  // Whelan p. 396: a quirk wider at the bottom than half its rise is coded as a fillet.
  if (e.type === "quirk" && e.w > e.h / 2 + CONFIG.eps) {
    out.push({
      level: "info",
      text: `Coded as FILLET: its bottom is wider than half its vertical rise${page("396")}.`,
    });
  }
  if (!e.cite && !implied)
    out.push({ level: "info", text: "Not cited in the name (your setting)." });
  if (isCitable(e.type) && e.cite && !implied) {
    // Whelan p. 395: a fillet or bevel that smoothly extends an arc isn't cited; advisory only.
    const limit = CONFIG.smoothExtensionDeg * DEG;
    const ends = b.ends[k] as Profile["ends"][number];
    const inner = k > 0 ? b.ends[k - 1] : undefined;
    const outer = k < n - 1 ? b.ends[k + 1] : undefined;
    const smoothIn =
      inner !== undefined &&
      isZero(e.step) &&
      inner.start.curved &&
      angleBetween(ends.end.phi, inner.start.phi) < limit;
    const smoothOut =
      outer !== undefined &&
      isZero((els[k + 1] as Element).step) &&
      outer.end.curved &&
      angleBetween(outer.end.phi, ends.start.phi) < limit;
    if (smoothIn || smoothOut) {
      out.push({
        level: "info",
        text: `This line runs smoothly out of a curve. Whelan doesn’t cite a fillet or bevel that is a smooth extension of an arc${page("395")}; untick “Cite in name” if that’s what it is.`,
      });
    }
  }
  if (isLyingOgee(e) && e.h / 2 > e.w / 4 + CONFIG.eps) {
    out.push({
      level: "info",
      text: "Drawn with half-circle humps: a lying ogee can’t be deeper, crest to trough, than half its width.",
      fix: { label: "Set to half the width", patch: { h: e.w / 2 } },
    });
  }
  // Whelan p. 398: a scotia with level ends is a flute.
  if (e.type === "scotia" && Math.abs(e.r) < CONFIG.tol) {
    out.push({
      level: "warn",
      text: `Both ends are at the same level, so by definition this is a FLUTE${page("398")}.`,
      fix: { label: "Make it a flute", patch: { type: "flute" } },
    });
  }
  // Whelan p. 396: an astragal without its outer fillet is a bead.
  if (e.type === "astragal" && e.h < CONFIG.tol) {
    out.push({
      level: "warn",
      text: `An astragal has a fillet at its outer end${page("396")}; without one it is a BEAD.`,
      fix: { label: "Add a 1⁄16″ fillet", patch: { h: SIXTEENTH } },
    });
  }
  // Whelan p. 403: a bead is at most a half circle.
  if (e.type === "bead" && e.h > e.w / 2 + CONFIG.tol) {
    out.push({
      level: "warn",
      text: `More than a half circle, so not a BEAD by definition${page("403")}.`,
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
  const quirked = quirkedBeadNote(e, k, els, b);
  if (quirked !== undefined) out.push(quirked);
  return out;
}

/**
 * Whether the step at element k (k ≥ 1) is named raised or dropped (Whelan p. 395), with the
 * note explaining why not when it isn't.
 */
function stepModifier(
  k: number,
  els: ReadonlyArray<Element>,
  b: Profile,
): { readonly mod: "" | "raised" | "dropped"; readonly note?: NamingNote } {
  const st = (els[k] as Element).step;
  const dir = st > 0 ? -Math.PI / 2 : Math.PI / 2;
  const edgeEnd = (b.ends[k] as Profile["ends"][number]).end;
  const innerStart = (b.ends[k - 1] as Profile["ends"][number]).start;
  const continuation = CONFIG.continuationDeg * DEG;
  // INTERPRETATION: a step that runs straight on from a vertical end isn't named; the modifiers
  // are optional (Whelan p. 395).
  if (
    angleBetween(edgeEnd.phi, dir) < continuation ||
    angleBetween(innerStart.phi, dir) < continuation
  ) {
    return {
      mod: "",
      note: {
        level: "info",
        text: "Step not named raised or dropped: it runs straight on from a vertical end of the next element (an interpretation; the modifiers are optional, p. 395).",
      },
    };
  }
  // Whelan p. 400: a step between two curves that would otherwise join smoothly is implied.
  if (
    edgeEnd.curved &&
    innerStart.curved &&
    nearHorizontal(edgeEnd.phi) &&
    nearHorizontal(innerStart.phi) &&
    angleBetween(edgeEnd.phi, innerStart.phi) < CONFIG.smoothJoinDeg * DEG
  ) {
    return {
      mod: "",
      note: {
        level: "info",
        text: `Step implied, not named: without it these two curves would join smoothly into one element${page("400")}.`,
      },
    };
  }
  return { mod: st > 0 ? "raised" : "dropped" };
}

/**
 * True when element k (k ≥ 1) and the element inward of it join smoothly, with no quirk, step,
 * point or corner between them: Whelan hyphenates their names (p. 400).
 */
export function joinsSmoothly(els: ReadonlyArray<Element>, b: Profile, k: number): boolean {
  const outer = els[k] as Element;
  const inner = els[k - 1] as Element;
  const outerEnd = (b.ends[k] as Profile["ends"][number]).end;
  const innerStart = (b.ends[k - 1] as Profile["ends"][number]).start;
  return (
    outer.type !== "quirk" &&
    inner.type !== "quirk" &&
    isZero(outer.step) &&
    outerEnd.curved &&
    innerStart.curved &&
    angleBetween(outerEnd.phi, innerStart.phi) < CONFIG.smoothJoinDeg * DEG
  );
}

/** True when an end is curved and runs within the smooth-join angle of horizontal. */
export function endsLevel(end: Profile["ends"][number]["end"]): boolean {
  return end.curved && Math.abs(Math.sin(end.phi)) < Math.sin(CONFIG.smoothJoinDeg * DEG);
}

// Whelan p. 400: a fillet between two curved ends that would join smoothly is understood.
function isImpliedFillet(k: number, els: ReadonlyArray<Element>, b: Profile): boolean {
  const e = els[k] as Element;
  const outer = els[k + 1];
  if (e.type !== "fillet" || k === 0 || outer === undefined) return false;
  if (!isZero(e.step) || !isZero(outer.step)) return false;
  const tb = (b.ends[k + 1] as Profile["ends"][number]).end;
  const ta = (b.ends[k - 1] as Profile["ends"][number]).start;
  return (
    tb.curved &&
    ta.curved &&
    angleBetween(tb.phi, ta.phi) < CONFIG.smoothJoinDeg * DEG &&
    !nearHorizontal(tb.phi)
  );
}

/** Names and codes a profile by Whelan's systematic naming (appendix 2, pp. 393–405). */
export function nameProfile(
  els: ReadonlyArray<Element>,
  b: Profile,
  opts: NamingOptions,
): NamingResult {
  const n = els.length;
  if (n === 0) {
    return {
      name: "(empty profile)",
      code: "none",
      listing: "",
      notes: [],
      labels: [],
      codes: [],
      implied: [],
    };
  }
  const sizes = b.segments.map(boundsDiagonal);
  const implied = els.map((_, k) => isImpliedFillet(k, els, b));
  // Whelan p. 396: a quirk wider at the bottom than half its rise is coded as a fillet.
  const asFillet = els.map((e) => e.type === "quirk" && e.w > e.h / 2 + CONFIG.eps);
  const notes: Array<Array<NamingNote>> = els.map((e, k) => [
    ...elementNotes(e, k, els, b, implied[k] === true),
  ]);
  const first = notes[0] as Array<NamingNote>;
  if (b.raisedInner) {
    first.push({
      level: "warn",
      text: "The innermost element can’t be raised above the board face; that step is ignored.",
    });
  }
  if (b.faceGap > CONFIG.faceGapIn) {
    first.push({
      level: "info",
      text: `The board face sits at the profile’s highest point, ${frac(b.faceGap)} above this element’s inner end, so a vertical wall closes the cut there.`,
    });
  }
  const stepMod: Array<"" | "raised" | "dropped"> = els.map(() => "");
  for (let k = 1; k < n; k++) {
    if (isZero((els[k] as Element).step) || !opts.stepMods) continue;
    const s = stepModifier(k, els, b);
    stepMod[k] = s.mod;
    if (s.note !== undefined) (notes[k] as Array<NamingNote>).push(s.note);
  }

  const mods = (k: number): ReadonlyArray<NameModifier> => {
    const sm = stepMod[k] as "" | "raised" | "dropped";
    const shape = SHAPE_MODIFIERS.filter((m) => hasModifier(els[k] as Element, m));
    return sm === "" ? shape : [sm, ...shape];
  };
  const words = (l: ReadonlyArray<NameModifier>): string => l.map((m) => m + " ").join("");
  const letters = (l: ReadonlyArray<NameModifier>): string =>
    l.map((m) => MODIFIER_CODE[m]).join("");
  const typeOf = (k: number): ElementType =>
    asFillet[k] === true ? "fillet" : (els[k] as Element).type;
  const cited = (k: number): boolean => implied[k] !== true && (els[k] as Element).cite;

  const items: Array<Item> = [];
  let i = 0;
  while (i < n) {
    if (!cited(i)) {
      i++;
      continue;
    }
    const e = els[i] as Element;
    const j = i + 1;
    const ej = els[j];
    // Whelan p. 397: QUIRK OVOLO, QUIRK OGEE and QUIRK BEAD are single items coded Q plus a letter.
    if (
      e.type === "quirk" &&
      asFillet[i] !== true &&
      ej !== undefined &&
      cited(j) &&
      isZero(ej.step) &&
      QUIRK_PARTNERS.has(ej.type)
    ) {
      const partner = TYPE_INFO[ej.type];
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
      const partnerNotes = notes[j] as Array<NamingNote>;
      if (word === "GRECIAN") {
        partnerNotes.push({
          level: "info",
          text: `Elliptical, so named GRECIAN ${partner.name}; it is coded and filed as QUIRK ${partner.name}${page("397")}.`,
        });
      }
      // Whelan p. 397: QUIRK BEAD needs a circular arc that reaches the vertical at its outer end.
      if (ej.type === "bead" && ej.h < ej.w / 2 - CONFIG.tol) {
        partnerNotes.push({
          level: "warn",
          text: `Whelan keeps QUIRK BEAD for a circular arc that reaches the vertical at its outer end${page("397")}. This one doesn’t, so by his definitions it is a QUIRK OVOLO.`,
          fix: { label: "Make it a half circle", patch: { h: ej.w / 2 } },
        });
      }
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
      if (it.first === pv.last + 1 && joinsSmoothly(els, b, it.first)) {
        // Whelan p. 400: smoothly joined curves are hyphenated, in the code too (pp. 226–28).
        name += "-";
        code += "-";
        const tIn = (els[pv.last] as Element).type;
        const tOut = (els[it.first] as Element).type;
        const joinNotes = notes[it.first] as Array<NamingNote>;
        // Whelan p. 400: a smooth ovolo and cove make an ogee; a smooth cove and ovolo, a reverse ogee.
        if (tIn === "ovolo" && tOut === "cove") {
          joinNotes.push({
            level: "warn",
            text: `Joined smoothly, an ovolo and a cove make an OGEE${page("400")}. Use an ogee, or part them with a fillet.`,
          });
        }
        if (tIn === "cove" && tOut === "ovolo") {
          joinNotes.push({
            level: "warn",
            text: `Joined smoothly, a cove and an ovolo make a REVERSE OGEE${page("400")}. Use a reverse ogee, or part them with a step.`,
          });
        }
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
    name = "(nothing cited)";
    code = "none";
  }
  return {
    name,
    code,
    listing: items.map((it) => it.keys.join(" › ")).join(" › "),
    notes,
    labels: els.map((_, k) => words(mods(k)) + TYPE_INFO[typeOf(k)].name),
    codes: els.map((_, k) =>
      implied[k] === true ? "(F)" : letters(mods(k)) + TYPE_INFO[typeOf(k)].code,
    ),
    implied,
  };
}
