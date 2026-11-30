import type { ElementInput } from "../../src/core/element";
import type { Kit } from "../../src/core/cutcheck/kit";
import type { NamingOptions } from "../../src/core/naming/whelan";
import type { Analysis } from "../../src/core/analysis";
import type { Element } from "../../src/core/element";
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

/** A note as the prototype exported it. */
interface PrototypeNote {
  readonly level: string;
  readonly text: string;
}

/** The parts of a prototype export that the differential tests compare. */
export interface PrototypeDocument {
  readonly name: string;
  readonly code: string;
  readonly listedUnder: string;
  readonly overall: Measures;
  readonly elements: ReadonlyArray<{ readonly code: string; readonly cited: boolean }>;
  readonly namingNotes: ReadonlyArray<{
    readonly index: number;
    readonly notes: ReadonlyArray<PrototypeNote>;
  }>;
  readonly cutCheck: {
    readonly toolsNeeded: ReadonlyArray<string>;
    readonly problems: ReadonlyArray<PrototypeNote>;
    readonly elements: ReadonlyArray<{
      readonly level: string;
      readonly notes: ReadonlyArray<PrototypeNote>;
    }>;
  };
}

/** A prototype export as the goldens store it. */
export type GoldenDocument = PrototypeDocument;

/** The overall measures the differential tests compare within 0.005″. */
export interface Measures {
  readonly widthOn: number;
  readonly depthDown: number;
  readonly faceLevel: number;
  readonly chord: number;
}

/** What the differential tests compare exactly: names, codes, listing keys and note levels. */
export interface Comparable {
  readonly name: string;
  readonly code: string;
  readonly listing: string;
  readonly codes: ReadonlyArray<string>;
  readonly cited: ReadonlyArray<boolean>;
  readonly namingNotes: ReadonlyArray<readonly [number, ReadonlyArray<string>]>;
  readonly cut: ReadonlyArray<readonly [string, ReadonlyArray<string>]>;
  readonly problems: ReadonlyArray<string>;
  readonly tools: ReadonlyArray<string>;
}

/** Leaves out notes the prototype doesn't have. */
export type NoteFilter = (text: string) => boolean;

const KEEP_ALL: NoteFilter = () => true;

/**
 * Walls are set in with a rabbet plane where the prototype used a snipes bill, and
 * the port notes each one. So for a profile with walls the comparison leaves out the two tools a
 * wall can use and the port's wall notes; the unit tests check walls on their own.
 */
const WALL_TOOLS: ReadonlySet<string> = new Set(["Snipes bill", "Rabbets & chamfers"]);

/**
 * Where the port knowingly checks cuts differently from the prototype: walls set in
 * with a rabbet plane, and astragals, which the prototype checked against side-bead planes. For a
 * profile with an astragal the comparison leaves out the cut check entirely.
 */
export interface KnownDifferences {
  readonly walls: boolean;
  readonly astragal: boolean;
}

/** The known differences that apply to a profile. */
export function knownDifferences(els: ReadonlyArray<Element>, a: Analysis): KnownDifferences {
  return { walls: a.profile.walls.length > 0, astragal: els.some((e) => e.type === "astragal") };
}

function notWallNote(text: string): boolean {
  return !text.startsWith("Vertical wall");
}

function toolsToCompare(tools: ReadonlyArray<string>, walls: boolean): ReadonlyArray<string> {
  return walls ? tools.filter((t) => !WALL_TOOLS.has(t)) : tools;
}

function levels(notes: ReadonlyArray<PrototypeNote>, keep: NoteFilter): ReadonlyArray<string> {
  return notes.filter((n) => keep(n.text)).map((n) => n.level);
}

function nonEmpty(
  lists: ReadonlyArray<readonly [number, ReadonlyArray<string>]>,
): ReadonlyArray<readonly [number, ReadonlyArray<string>]> {
  return lists.filter(([, l]) => l.length > 0);
}

/** The port's results in the shape the differential tests compare. */
export function fromAnalysis(
  els: ReadonlyArray<Element>,
  a: Analysis,
  keep: NoteFilter = KEEP_ALL,
): Comparable {
  const d = knownDifferences(els, a);
  return {
    name: a.naming.name,
    code: a.naming.code,
    listing: a.naming.listing,
    codes: a.naming.codes,
    cited: els.map((e, k) => a.naming.implied[k] !== true && e.cite),
    namingNotes: nonEmpty(a.naming.notes.map((n, k) => [k, levels(n, keep)] as const)),
    cut: d.astragal
      ? []
      : a.cut.elements.map((c) => [c.level, levels(c.notes, notWallNote)] as const),
    problems: d.astragal ? [] : levels(a.cut.global, KEEP_ALL),
    tools: d.astragal ? [] : toolsToCompare(a.cut.tools, d.walls),
  };
}

/** A prototype export in the shape the differential tests compare. */
export function fromPrototype(
  doc: PrototypeDocument,
  d: KnownDifferences,
  keep: NoteFilter = KEEP_ALL,
): Comparable {
  return {
    name: doc.name,
    code: doc.code,
    listing: doc.listedUnder,
    codes: doc.elements.map((e) => e.code),
    cited: doc.elements.map((e) => e.cited),
    namingNotes: nonEmpty(doc.namingNotes.map((n) => [n.index, levels(n.notes, keep)] as const)),
    cut: d.astragal
      ? []
      : doc.cutCheck.elements.map((c) => [c.level, levels(c.notes, KEEP_ALL)] as const),
    problems: d.astragal ? [] : levels(doc.cutCheck.problems, KEEP_ALL),
    tools: d.astragal ? [] : toolsToCompare(doc.cutCheck.toolsNeeded, d.walls),
  };
}

/** The port's overall measures. */
export function measuresOf(a: Analysis): Measures {
  const b = a.profile;
  return { widthOn: b.width, depthDown: b.depth, faceLevel: b.endY, chord: b.chord };
}

/** The prototype's exports for each naming fixture (tests/fixtures/reference-outputs.json). */
export interface Goldens {
  readonly kit: Kit;
  readonly options: NamingOptions;
  readonly cases: ReadonlyArray<{ readonly expectedCode: string; readonly doc: GoldenDocument }>;
}

/** The goldens, typed. */
export const GOLDENS = goldens as Goldens;

/** The prototype's default kit, which its exports were checked against: the half set and more. */
export const PROTOTYPE_KIT: Kit = GOLDENS.kit;
