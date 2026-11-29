import type { JSONValue } from "../json";
import { isJSONObject } from "../json";

/** How many snipes bills the user owns. */
export type SnipesBills = "pair" | "one" | "none";

/** The planes the user owns. */
export interface Kit {
  /** Hollow and round numbers, one pair each. */
  readonly hr: ReadonlyArray<number>;
  /** Side-bead plane bead diameters, in inches. */
  readonly beads: ReadonlyArray<number>;
  readonly snipes: SnipesBills;
  readonly rabbets: boolean;
}

/** Hollow and round numbers offered in the kit editor. */
export const HR_NUMBERS: ReadonlyArray<number> = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18,
];

/** The half set: pairs No. 2 to 18, even numbers (Bickford 2017). */
export const HALF_SET: ReadonlyArray<number> = [2, 4, 6, 8, 10, 12, 14, 16, 18];

/** Side-bead plane sizes offered in the kit editor. */
export const BEAD_SIZES: ReadonlyArray<number> = [
  0.125, 0.1875, 0.25, 0.3125, 0.375, 0.4375, 0.5, 0.625, 0.75, 0.875, 1,
];

/** The kit a new user starts with. */
export const DEFAULT_KIT: Kit = {
  hr: HALF_SET,
  beads: [0.125, 0.1875, 0.25, 0.375],
  snipes: "pair",
  rabbets: true,
};

/** The local-storage key the kit is saved under. */
export const KIT_STORAGE_KEY = "molding-designer-kit-v1";

/**
 * The radius a hollow or round of number n cuts: n/16″ up to No. 12, then 1/8″ per number
 * (Bickford 2017; Underhill 2015).
 */
export function hrRadius(n: number): number {
  return n <= 12 ? n / 16 : 0.75 + (n - 12) / 8;
}

function numbers(v: JSONValue | undefined): ReadonlyArray<number> | undefined {
  if (!Array.isArray(v)) return undefined;
  const out = v.filter((x): x is number => typeof x === "number" && Number.isFinite(x));
  return out.length === v.length ? out : undefined;
}

function isSnipes(v: JSONValue | undefined): v is SnipesBills {
  return v === "pair" || v === "one" || v === "none";
}

/**
 * Reads a saved kit. Returns the default kit when nothing is saved or the saved value isn't a
 * kit; fields that are missing or malformed take their defaults.
 */
export function parseStoredKit(text: string | null): Kit {
  if (text === null) return DEFAULT_KIT;
  let raw: JSONValue;
  try {
    raw = JSON.parse(text) as JSONValue;
  } catch {
    return DEFAULT_KIT;
  }
  if (!isJSONObject(raw)) return DEFAULT_KIT;
  const hr = numbers(raw["hr"]);
  if (hr === undefined) return DEFAULT_KIT;
  const snipes = raw["snipes"];
  const rabbets = raw["rabbets"];
  return {
    hr,
    beads: numbers(raw["beads"]) ?? DEFAULT_KIT.beads,
    snipes: isSnipes(snipes) ? snipes : DEFAULT_KIT.snipes,
    rabbets: typeof rabbets === "boolean" ? rabbets : DEFAULT_KIT.rabbets,
  };
}
