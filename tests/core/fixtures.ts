import type { ElementInput } from "../../src/core/element";
import type { NamingOptions } from "../../src/core/naming/whelan";
import naming from "../fixtures/whelan-naming.json";

/** One naming regression case from tests/fixtures/whelan-naming.json. */
export interface NamingCase {
  readonly expectedCode: string;
  readonly expectedName: string;
  readonly source: string;
  readonly elements: ReadonlyArray<ElementInput>;
}

/** One two-sided naming case: the left side, the center element, and the right side or a mirror. */
export interface TwoSidedNamingCase {
  readonly expectedCode: string;
  readonly expectedName: string;
  readonly source: string;
  readonly left: ReadonlyArray<ElementInput>;
  readonly center: ElementInput;
  readonly mirror: boolean;
  readonly right: ReadonlyArray<ElementInput>;
}

/** Codes that start a profile naming to another code, with the reason they can't name back. */
export interface RoundTripException {
  readonly name: string;
  readonly reason: string;
  readonly codes: ReadonlyArray<string>;
}

/** The naming fixtures, typed. */
export const NAMING_CASES = naming.cases as ReadonlyArray<NamingCase>;

/** The two-sided naming fixtures, typed. */
export const TWO_SIDED_NAMING_CASES = naming.twoSidedCases as ReadonlyArray<TwoSidedNamingCase>;

/** The round-trip exceptions, typed. */
export const ROUND_TRIP_EXCEPTIONS =
  naming.roundTripExceptions as ReadonlyArray<RoundTripException>;

/** The options every naming fixture uses. */
export const NAMING_OPTIONS = naming.options as NamingOptions;
