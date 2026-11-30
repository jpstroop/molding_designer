import type { Analysis } from "../analysis";
import type { Element } from "../element";
import type { ElementInput } from "../element";
import type { ElementType } from "../element";
import type { ShapeModifier } from "../element";
import { allowedModifiers } from "../element";
import { ELEMENT_TYPES } from "../element";
import type { JSONObject } from "../json";
import type { JSONValue } from "../json";
import { isJSONObject } from "../json";
import type { NamingOptions } from "../naming/whelan";
import { DEFAULT_NAMING_OPTIONS } from "../naming/whelan";
import { nameProfile } from "../naming/whelan";
import { paramSpecs } from "../params";
import type { V1Quirk } from "./migrate-v1";
import { migrateV1 } from "./migrate-v1";

/** The profile's name and codes in Whelan's systematic naming, with the options that shape them. */
export interface WhelanNaming {
  readonly name: string;
  /** The code with and without the raised and dropped letters, the one option that changes it. */
  readonly codes: { readonly withSteps: string; readonly withoutSteps: string };
  readonly options: NamingOptions;
}

/** One element as written: its type, modifier, settings and flags, each only when it applies. */
export type ExportedElement = JSONObject;

/**
 * The version 2 JSON document: what the tool needs to rebuild the profile,
 * plus its name and code for people reading the file.
 */
export interface ProfileDocument {
  readonly format: "molding-profile";
  readonly version: 2;
  readonly units: "in";
  readonly whelan: WhelanNaming;
  readonly elements: ReadonlyArray<ExportedElement>;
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

function exportElement(e: Element, k: number): ExportedElement {
  const out: Record<string, JSONValue> = { type: e.type };
  if (e.mod !== "") out["modifier"] = e.mod;
  for (const s of paramSpecs(e, k === 0)) out[s.json] = e[s.key];
  if (e.type === "astragal") out["innerFillet"] = e.fi;
  if (!e.cite) out["cite"] = false;
  return out;
}

/**
 * The version 2 document for a profile and its naming options, named by its analysis. Both codes
 * are written: naming steps as raised or dropped (Whelan p. 395) is the only option that changes
 * the code.
 */
export function exportDocument(
  els: ReadonlyArray<Element>,
  opts: NamingOptions,
  a: Analysis,
): ProfileDocument {
  const other = nameProfile(els, a.profile, { ...opts, stepMods: !opts.stepMods }).code;
  return {
    format: "molding-profile",
    version: 2,
    units: "in",
    whelan: {
      name: a.naming.name,
      codes: opts.stepMods
        ? { withSteps: a.naming.code, withoutSteps: other }
        : { withSteps: other, withoutSteps: a.naming.code },
      options: opts,
    },
    elements: els.map(exportElement),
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
  const whelan = doc["whelan"];
  const raw = isJSONObject(whelan) ? whelan["options"] : undefined;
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
 * Reads a profile document of version 1 or 2. Only `elements` and `whelan.options` are read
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

/**
 * The message to show for a failed import. Rethrows anything that isn't a {@link DocumentError},
 * since that is a bug and not a bad document.
 */
export function importErrorMessage(err: unknown): string {
  if (err instanceof DocumentError) return err.message;
  throw err;
}

/** Serializes a document as the tool exports it: two-space indented JSON. */
export function serializeDocument(doc: ProfileDocument): string {
  return JSON.stringify(doc, null, 2);
}
