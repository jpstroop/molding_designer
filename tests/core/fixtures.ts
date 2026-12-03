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

/** The naming fixtures, typed. */
export const NAMING_CASES = naming.cases as ReadonlyArray<NamingCase>;

/** The options every naming fixture uses. */
export const NAMING_OPTIONS = naming.options as NamingOptions;
