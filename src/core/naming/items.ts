import { CONFIG } from "../config";
import type { ElementType } from "../elementType";
import { TYPE_INFO } from "../elementType";
import { hasModifier } from "../element";
import type { Profile } from "../geometry/build";
import { boundsDiagonal } from "../geometry/primitives";
import { joinsSmoothly } from "./joins";
import type { QuirkedBead } from "./quirkedBead";
import type { ElementReading } from "./readings";
import { modifierLetters } from "./readings";
import { modifierWords } from "./readings";

/** One item of a name: an element, or elements named together as one, with its size. */
export interface NameItem {
  readonly label: string;
  readonly code: string;
  /** Where the item falls in Whelan's chapter 11 list. */
  readonly keys: ReadonlyArray<string>;
  readonly first: ElementReading;
  readonly last: ElementReading;
  /** The diagonal of its bounding box, its size for "with" and "and". */
  readonly size: number;
}

const SMOOTH_PAIRS: Readonly<Record<string, ElementType>> = {
  "ovolo cove": "ogee",
  "cove ovolo": "reverseOgee",
};

/** A quirked bead's item: the bead itself, or the bead outward of a quirk's narrow bottom. */
function quirkPair(
  a: ElementReading,
  b: ElementReading | undefined,
): { readonly last: ElementReading; readonly quirked: QuirkedBead } | undefined {
  if (a.quirked !== undefined) return { last: a, quirked: a.quirked };
  if (b?.quirked?.via === "fillet") return { last: b, quirked: b.quirked };
  return undefined;
}

/** The item that starts with the cited element `a`, with `b` the element outward of it. */
function itemFrom(
  a: ElementReading,
  b: ElementReading | undefined,
  profile: Profile,
  grecian: boolean,
): NameItem {
  // Whelan pp. 396–97: a quirked bead is a QUIRK BEAD, or a QUIRK OVOLO short of a half circle.
  const pair = quirkPair(a, b);
  if (pair !== undefined) {
    const { last } = pair;
    const partner = TYPE_INFO[pair.quirked.partner];
    return {
      label: modifierWords(last.mods) + "QUIRK " + partner.name,
      code: modifierLetters(last.mods) + "Q" + partner.code,
      keys: ["QUIRK", partner.name],
      first: a,
      last,
      size: last.joint.size,
    };
  }
  // Whelan p. 400: a smooth ovolo and cove make an ogee; a smooth cove and ovolo, a reverse ogee.
  const whole =
    b !== undefined && b.cited && joinsSmoothly(b.joint, a.joint)
      ? SMOOTH_PAIRS[`${a.joint.element.type} ${b.joint.element.type}`]
      : undefined;
  if (b !== undefined && whole !== undefined) {
    const t = TYPE_INFO[whole];
    return {
      label: modifierWords(a.mods) + t.name,
      code: modifierLetters(a.mods) + t.code,
      keys: [t.name],
      first: a,
      last: b,
      size: boundsDiagonal(profile.segments.slice(a.k, b.k + 1).flat()),
    };
  }
  // Whelan p. 397: QUIRK OVOLO, QUIRK OGEE and QUIRK BEAD are single items coded Q plus a letter.
  if (b?.pairsWithInner === true) {
    const partner = TYPE_INFO[b.type];
    const ej = b.joint.element;
    // Whelan pp. 397–98: an elliptical quirk ovolo or ogee is GRECIAN, still filed as QUIRK.
    const elliptical =
      ej.type !== "bead" && !hasModifier(ej, "lying") && Math.abs(ej.w - ej.h) > CONFIG.tol;
    const word = grecian && elliptical ? "GRECIAN" : "QUIRK";
    return {
      label: modifierWords(a.mods) + word + " " + modifierWords(b.mods) + partner.name,
      code: modifierLetters(a.mods) + "Q" + modifierLetters(b.mods) + partner.code,
      keys: ["QUIRK", partner.name],
      first: a,
      last: b,
      size: b.joint.size,
    };
  }
  const t = TYPE_INFO[a.type];
  return {
    label: modifierWords(a.mods) + t.name,
    code: modifierLetters(a.mods) + t.code,
    keys: [t.name],
    first: a,
    last: a,
    size: a.joint.size,
  };
}

/**
 * The items of a name, innermost first: the cited elements, with those Whelan names together
 * grouped as one. `grecian` names an elliptical quirk ovolo or ogee GRECIAN.
 */
export function nameItems(
  readings: ReadonlyArray<ElementReading>,
  profile: Profile,
  grecian: boolean,
): ReadonlyArray<NameItem> {
  const items: Array<NameItem> = [];
  let i = 0;
  for (let a = readings[0]; a !== undefined; a = readings[i]) {
    if (!a.cited) {
      i++;
      continue;
    }
    const item = itemFrom(a, readings[i + 1], profile, grecian);
    items.push(item);
    i = item.last.k + 1;
  }
  return items;
}
