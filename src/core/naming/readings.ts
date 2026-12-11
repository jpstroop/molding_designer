import { CONFIG } from "../config";
import type { ElementType } from "../elementType";
import { TYPE_INFO } from "../elementType";
import { hasModifier } from "../element";
import type { NameModifier } from "../modifier";
import { MODIFIER_INFO } from "../modifier";
import { SHAPE_MODIFIERS } from "../modifier";
import type { Joint } from "./joints";
import { isFlush } from "./joins";
import { isImpliedFillet } from "./joins";
import { stepModifier } from "./joins";
import type { QuirkedBead } from "./quirkedBead";
import { quirkedBead } from "./quirkedBead";

/** One element as naming reads it, with what it takes from its neighbors. */
interface Reading {
  readonly k: number;
  readonly joint: Joint;
  readonly implied: boolean;
  readonly asFillet: boolean;
  readonly quirked: QuirkedBead | undefined;
  readonly cited: boolean;
}

/** One element as naming reads it: what it takes from its neighbors, its modifiers and type. */
export interface ElementReading extends Reading {
  readonly mods: ReadonlyArray<NameModifier>;
  readonly type: ElementType;
  /** It pairs with the quirk inward of it as one item (Whelan p. 397). */
  readonly pairsWithInner: boolean;
}

/** Modifiers as they are written in a name, each followed by a space. */
export function modifierWords(mods: ReadonlyArray<NameModifier>): string {
  return mods.map((m) => m + " ").join("");
}

/** Modifiers as they are written in a code: their letters. */
export function modifierLetters(mods: ReadonlyArray<NameModifier>): string {
  return mods.map((m) => MODIFIER_INFO[m].code).join("");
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

function reading(all: ReadonlyArray<Joint>, joint: Joint, k: number): Reading {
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
}

function named(
  r: Reading,
  inner: Reading | undefined,
  outer: Reading | undefined,
  stepMods: boolean,
): ElementReading {
  const e = r.joint.element;
  // Whelan p. 397: the drop beside a quirked bead, or below its quirk's bottom, is the quirk.
  const inQuirk = r.quirked?.via === "drop" || outer?.quirked?.via === "fillet";
  const step =
    inner === undefined || isFlush(e) || !stepMods || inQuirk
      ? undefined
      : stepModifier(r.joint, inner.joint);
  const shape = SHAPE_MODIFIERS.filter((m) => hasModifier(e, m));
  // Whelan p. 397: a quirk paired with a bead short of a half circle makes a QUIRK OVOLO.
  const pairsWithInner =
    inner?.joint.element.type === "quirk" &&
    !inner.asFillet &&
    inner.cited &&
    r.cited &&
    isFlush(e) &&
    TYPE_INFO[e.type].quirkPartner;
  return {
    ...r,
    mods: step === undefined ? shape : [step, ...shape],
    type: typeOf(r, outer, pairsWithInner),
    pairsWithInner,
  };
}

/**
 * Each element of a profile as naming reads it, indexed like the elements. `stepMods` names steps
 * as raised or dropped.
 */
export function readElements(
  all: ReadonlyArray<Joint>,
  stepMods: boolean,
): ReadonlyArray<ElementReading> {
  const readings = all.map((joint, k) => reading(all, joint, k));
  return readings.map((r, k) => named(r, readings[k - 1], readings[k + 1], stepMods));
}

/** An element's name with its modifiers, as it labels the element alone. */
export function readingLabel(r: ElementReading): string {
  const quirk = r.quirked?.via === "drop" ? "QUIRK " : "";
  return modifierWords(r.mods) + quirk + TYPE_INFO[r.type].name;
}

/** An element's code alone; "(F)" for an implied fillet. */
export function readingCode(r: ElementReading): string {
  if (r.implied) return "(F)";
  const quirk = r.quirked?.via === "drop" ? "Q" : "";
  return modifierLetters(r.mods) + quirk + TYPE_INFO[r.type].code;
}
