import { CONFIG } from "../config";
import type { ProfileElement } from "../element";
import type { Profile } from "../geometry/build";
import { joints } from "./joints";
import { joinsSmoothly } from "./joins";
import type { NameItem } from "./items";
import { nameItems } from "./items";
import type { NamingNote } from "./notes";
import { profileNotes } from "./notes";
import { readElements } from "./readings";
import { readingCode } from "./readings";
import { readingLabel } from "./readings";

/** The code of a profile with nothing in its name: empty, or with nothing cited. */
export const NO_CODE = "none";

/** The name of a profile whose elements are all left out of the name. */
export const NOTHING_CITED = "(nothing cited)";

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

const EMPTY: NamingResult = {
  name: "(empty profile)",
  code: NO_CODE,
  cited: false,
  listing: "",
  notes: [],
  labels: [],
  codes: [],
  implied: [],
};

/** The name and code of a profile's items, joined as Whelan joins them. */
function joinItems(items: ReadonlyArray<NameItem>): {
  readonly name: string;
  readonly code: string;
} {
  if (items.length === 0) return { name: NOTHING_CITED, code: NO_CODE };
  let name = "";
  let code = "";
  items.forEach((it, idx) => {
    const pv = items[idx - 1];
    if (pv !== undefined) {
      if (it.first.k === pv.last.k + 1 && joinsSmoothly(it.first.joint, pv.last.joint)) {
        // Whelan p. 400: smoothly joined curves are hyphenated, in the code too (pp. 226–28).
        name += "-";
        code += "-";
      } else {
        // Whelan p. 401: "with" when the next item is smaller, otherwise "and".
        // INTERPRETATION: size is the diagonal of each element's bounding box.
        // INTERPRETATION: a connective at every join, where some of his examples use commas.
        name += it.size < pv.size - CONFIG.tol ? " with " : " and ";
      }
    }
    name += it.label;
    code += it.code;
  });
  return { name, code };
}

/**
 * Names and codes a profile by Whelan's systematic naming (appendix 2, pp. 393–405). `stepMods`
 * names steps as raised or dropped (p. 395); the designer always does, and leaves them out only
 * for the code without step letters.
 */
export function nameProfile(
  elements: ReadonlyArray<ProfileElement>,
  profile: Profile,
  stepMods = true,
): NamingResult {
  if (elements.length === 0) return EMPTY;
  const readings = readElements(joints(elements, profile), stepMods);
  const items = nameItems(readings, profile);
  return {
    ...joinItems(items),
    cited: items.length > 0,
    listing: items.map((it) => it.keys.join(" › ")).join(" › "),
    notes: profileNotes(elements, profile.raisedInner),
    labels: readings.map(readingLabel),
    codes: readings.map(readingCode),
    implied: readings.map((r) => r.implied),
  };
}
