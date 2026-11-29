import type { Analysis } from "../analysis";
import type { SnipesBills } from "../cutcheck/kit";
import type { Kit } from "../cutcheck/kit";
import { hrRadius } from "../cutcheck/kit";
import type { CutLevel } from "../cutcheck/assess";
import type { Element } from "../element";
import type { ElementInput } from "../element";
import type { ElementType } from "../element";
import type { ShapeModifier } from "../element";
import { allowedModifiers } from "../element";
import { ELEMENT_TYPES } from "../element";
import { TYPE_INFO } from "../element";
import { samplePath } from "../geometry/primitives";
import type { JSONObject } from "../json";
import type { JSONValue } from "../json";
import { isJSONObject } from "../json";
import type { NamingOptions } from "../naming/whelan";
import { DEFAULT_NAMING_OPTIONS } from "../naming/whelan";
import { paramSpecs } from "../params";
import { round4 } from "../units";
import type { V1Quirk } from "./migrate-v1";
import { migrateV1 } from "./migrate-v1";

/** A note as exported: level and text, without fixes. */
export interface ExportedNote {
  readonly level: string;
  readonly text: string;
}

/** The version 2 JSON document. */
export interface ProfileDocument {
  readonly format: "molding-profile";
  readonly version: 2;
  readonly units: "in";
  readonly name: string;
  readonly code: string;
  readonly listedUnder: string;
  readonly naming: { readonly system: string; readonly options: NamingOptions };
  readonly conventions: {
    readonly nameOrder: string;
    readonly view: string;
    readonly step: string;
    readonly geometryOrigin: string;
  };
  readonly overall: {
    readonly widthOn: number;
    readonly depthDown: number;
    readonly faceLevel: number;
    readonly chord: number;
    readonly chordAngleDeg: number;
    readonly chordNote: string;
  };
  readonly elements: ReadonlyArray<JSONObject>;
  readonly namingNotes: ReadonlyArray<{
    readonly index: number;
    readonly notes: ReadonlyArray<ExportedNote>;
  }>;
  readonly toolKit: {
    readonly hollowsAndRounds: ReadonlyArray<{ readonly number: number; readonly radius: number }>;
    readonly beadingPlanes: ReadonlyArray<number>;
    readonly snipesBills: SnipesBills;
    readonly rabbetsAndChamfers: boolean;
  };
  readonly cutCheck: {
    readonly toolsNeeded: ReadonlyArray<string>;
    readonly problems: ReadonlyArray<ExportedNote>;
    readonly elements: ReadonlyArray<{
      readonly index: number;
      readonly level: CutLevel;
      readonly notes: ReadonlyArray<ExportedNote>;
    }>;
  };
  readonly geometry: {
    readonly points: ReadonlyArray<readonly [number, number]>;
    readonly svgPathInches: string;
  };
}

/** What an import yields: the elements and options; everything else is recomputed. */
export interface ImportedProfile {
  readonly elements: ReadonlyArray<ElementInput>;
  readonly options: NamingOptions;
  readonly fromVersion: 1 | 2;
}

/** A document that can't be imported, with a message for the user. */
export class DocumentError extends Error {
  override readonly name = "DocumentError";
}

const CONVENTIONS: ProfileDocument["conventions"] = {
  nameOrder:
    "elements[0] is the innermost element (furthest from the board edge); the last element is at the board edge",
  view: "from the rear of the plane; board edge on the left; x increases away from the edge; y increases upward",
  step: "vertical step (in) at an element’s inner end, relative to the next element inward: positive = raised, negative = dropped. For elements[0] a negative value sinks it below the board face",
  geometryOrigin:
    "x = 0 at the board edge, y = 0 at the lowest point of the profile; points run from the board edge inward and end where the profile meets the board face",
};

function exportElement(e: Element, k: number, a: Analysis): JSONObject {
  const out: Record<string, JSONValue> = {
    type: e.type,
    name: TYPE_INFO[e.type].name,
    code: a.naming.codes[k] as string,
    modifier: e.mod,
    cited: a.naming.implied[k] !== true && e.cite,
  };
  for (const s of paramSpecs(e, k === 0)) out[s.json] = e[s.key];
  if (e.type === "astragal") out["innerFillet"] = e.fi;
  if (!e.cite) out["cite"] = false;
  return out;
}

function plainNotes(
  notes: ReadonlyArray<{ readonly level: string; readonly text: string }>,
): ReadonlyArray<ExportedNote> {
  return notes.map((n) => ({ level: n.level, text: n.text }));
}

/** The version 2 document for a profile, its options and the kit it was checked against. */
export function exportDocument(
  els: ReadonlyArray<Element>,
  opts: NamingOptions,
  kit: Kit,
  a: Analysis,
): ProfileDocument {
  const b = a.profile;
  const points = samplePath(b.path, b.start).map((p): readonly [number, number] => [
    round4(p[0]),
    round4(p[1]),
  ]);
  return {
    format: "molding-profile",
    version: 2,
    units: "in",
    name: a.naming.name,
    code: a.naming.code,
    listedUnder: a.naming.listing,
    naming: { system: "Whelan, The Wooden Plane (1993), appendix 2", options: opts },
    conventions: CONVENTIONS,
    overall: {
      widthOn: round4(b.width),
      depthDown: round4(b.depth),
      faceLevel: round4(b.endY),
      chord: round4(b.chord),
      chordAngleDeg: Math.round(b.chordAngleDeg * 10) / 10,
      chordNote:
        "straight line from where the profile leaves the board edge to where it meets the board face",
    },
    elements: els.map((e, k) => exportElement(e, k, a)),
    namingNotes: a.naming.notes.flatMap((l, k) =>
      l.length > 0 ? [{ index: k, notes: plainNotes(l) }] : [],
    ),
    toolKit: {
      hollowsAndRounds: [...kit.hr]
        .sort((x, y) => x - y)
        .map((n) => ({ number: n, radius: hrRadius(n) })),
      beadingPlanes: [...kit.beads].sort((x, y) => x - y),
      snipesBills: kit.snipes,
      rabbetsAndChamfers: kit.rabbets,
    },
    cutCheck: {
      toolsNeeded: a.cut.tools,
      problems: plainNotes(a.cut.global),
      elements: a.cut.elements.map((c, k) => ({
        index: k,
        level: c.level,
        notes: plainNotes(c.notes),
      })),
    },
    geometry: {
      points,
      svgPathInches: points
        .map((p, k) => (k > 0 ? "L" : "M") + `${p[0]} ${round4(-p[1])}`)
        .join(" "),
    },
  };
}

function isElementType(v: JSONValue | undefined): v is ElementType {
  return typeof v === "string" && (ELEMENT_TYPES as ReadonlyArray<string>).includes(v);
}

function readNumber(item: JSONObject, key: string, where: string): number | undefined {
  const v = item[key];
  if (v === undefined) return undefined;
  if (typeof v !== "number" || !Number.isFinite(v)) {
    throw new DocumentError(`${where}: "${key}" should be a number.`);
  }
  return v;
}

function readBoolean(obj: JSONObject, key: string, where: string): boolean | undefined {
  const v = obj[key];
  if (v === undefined) return undefined;
  if (typeof v !== "boolean")
    throw new DocumentError(`${where}: "${key}" should be true or false.`);
  return v;
}

function readElement(item: JSONValue, i: number): ElementInput {
  const where = `Element ${i + 1}`;
  if (!isJSONObject(item) || !isElementType(item["type"])) {
    const type = isJSONObject(item) ? JSON.stringify(item["type"] ?? null) : JSON.stringify(item);
    throw new DocumentError(`Unknown element type at position ${i + 1}: ${type}`);
  }
  const type = item["type"];
  const modifier = item["modifier"];
  const mod: ShapeModifier = allowedModifiers(type).find((m) => m === modifier) ?? "";
  const out: { -readonly [K in keyof ElementInput]: ElementInput[K] } = { type, mod };
  for (const s of paramSpecs({ type, mod }, i === 0)) {
    const v = readNumber(item, s.json, where);
    if (v !== undefined) out[s.key] = v;
  }
  const cite = readBoolean(item, "cite", where);
  if (cite !== undefined) out.cite = cite;
  if (type === "astragal") out.fi = readBoolean(item, "innerFillet", where) ?? true;
  return out;
}

function readOptions(doc: JSONObject): NamingOptions {
  const naming = doc["naming"];
  const raw = isJSONObject(naming) ? naming["options"] : undefined;
  if (!isJSONObject(raw)) return DEFAULT_NAMING_OPTIONS;
  const connectives = raw["connectives"] ?? DEFAULT_NAMING_OPTIONS.connectives;
  if (connectives !== "last" && connectives !== "every") {
    throw new DocumentError('Naming options: "connectives" should be "last" or "every".');
  }
  const flag = (key: "grecian" | "stepMods" | "left" | "edge"): boolean =>
    readBoolean(raw, key, "Naming options") ?? DEFAULT_NAMING_OPTIONS[key];
  return {
    connectives,
    grecian: flag("grecian"),
    stepMods: flag("stepMods"),
    left: flag("left"),
    edge: flag("edge"),
  };
}

/**
 * Reads a profile document of version 1 or 2. Only `elements` and `naming.options` are read
 *. Throws a {@link DocumentError} with a message for the user when the
 * document can't be read.
 */
export function parseDocument(text: string): ImportedProfile {
  let doc: JSONValue;
  try {
    doc = JSON.parse(text) as JSONValue;
  } catch (err) {
    throw new DocumentError(`That is not valid JSON: ${(err as Error).message}`);
  }
  const list = isJSONObject(doc) ? doc["elements"] : undefined;
  if (!isJSONObject(doc) || !Array.isArray(list))
    throw new DocumentError('No "elements" array found.');
  const version = doc["version"];
  const v1 = !(typeof version === "number" && version >= 2);
  const items = list as ReadonlyArray<JSONValue>;
  const elements = items.map(readElement);
  const options = readOptions(doc);
  if (!v1) return { elements, options, fromVersion: 2 };
  const quirks = items.map((item, i): V1Quirk | undefined => {
    const o = item as JSONObject;
    const where = `Element ${i + 1}`;
    return o["type"] === "quirk"
      ? { depth: readNumber(o, "depth", where), width: readNumber(o, "width", where) }
      : undefined;
  });
  return { elements: migrateV1(elements, quirks), options, fromVersion: 1 };
}

/** Serializes a document as the tool exports it: two-space indented JSON. */
export function serializeDocument(doc: ProfileDocument): string {
  return JSON.stringify(doc, null, 2);
}
