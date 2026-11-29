import type { ElementInput } from "../../src/core/element";
import type { Kit } from "../../src/core/cutcheck/kit";
import type { NamingOptions } from "../../src/core/naming/whelan";
import type { ProfileDocument } from "../../src/core/schema/v2";
import naming from "../fixtures/whelan-naming.json";
import goldens from "../fixtures/reference-outputs.json";

/** One naming regression case from tests/fixtures/whelan-naming.json. */
export interface NamingCase {
  readonly expectedCode: string;
  readonly expectedName: string;
  readonly source: string;
  readonly elements: ReadonlyArray<ElementInput>;
}

/** The naming fixtures, typed. */
export const NAMING_CASES = naming.cases as ReadonlyArray<NamingCase>;

/** The options every naming fixture uses. */
export const NAMING_OPTIONS = naming.options as NamingOptions;

/** A prototype export as the goldens store it: without conventions, kit or points. */
export type GoldenDocument = Omit<ProfileDocument, "conventions" | "toolKit" | "geometry"> & {
  readonly geometry: { readonly pointCount: number; readonly note: string };
};

/** The prototype's exports for each naming fixture (tests/fixtures/reference-outputs.json). */
export interface Goldens {
  readonly kit: Kit;
  readonly options: NamingOptions;
  readonly cases: ReadonlyArray<{ readonly expectedCode: string; readonly doc: GoldenDocument }>;
}

/** The goldens, typed. */
export const GOLDENS = goldens as Goldens;
