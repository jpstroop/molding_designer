import type { Element } from "../element";
import type { ElementInput } from "../element";
import type { ElementType } from "../element";
import type { ShapeModifier } from "../element";
import { allowedModifiers } from "../element";
import { ELEMENT_TYPES } from "../element";
import type { JSONObject } from "../json";
import type { JSONValue } from "../json";
import { isJSONObject } from "../json";
import type { CodeVariants } from "../naming/codes";
import type { RightSide } from "../sides";
import { CENTER_TYPES } from "../sides";
import { NO_CENTER } from "../sides";
import { patchCenter } from "../sides";
import type { ParamSpec } from "../params";
import { centerSpecs } from "../params";
import { paramSpecs } from "../params";
import type { V1Quirk } from "./migrate-v1";
import { migrateV1 } from "./migrate-v1";

/** The profile's name and codes in Whelan's systematic naming. */
export interface WhelanNaming {
  readonly name: string;
  /** The code with and without the raised and dropped letters, the one option that changes it. */
  readonly codes: CodeVariants;
}

/** One element as written: its type, modifier, settings and flags, each only when it applies. */
export type ExportedElement = JSONObject;

/** The right side as written: whether it mirrors the left, the center element, and its elements. */
export interface ExportedRightSide {
  readonly mirror: boolean;
  readonly center: ExportedElement;
  readonly elements: ReadonlyArray<ExportedElement>;
}

/**
 * The version 3 JSON document: what the tool needs to rebuild the profile,
 * plus its name and code for people reading the file. `right` appears only for a profile with
 * something on its right side.
 */
export interface ProfileDocument {
  readonly format: "molding-profile";
  readonly version: 3;
  readonly units: "in";
  readonly whelan: WhelanNaming;
  readonly elements: ReadonlyArray<ExportedElement>;
  readonly right?: ExportedRightSide;
}

/** An imported right side, before its elements get ids; the center element has its own. */
export interface ImportedRightSide {
  readonly elements: ReadonlyArray<ElementInput>;
  readonly mirror: boolean;
  readonly center: Element;
}

/** What an import yields: both sides; everything else is recomputed. */
export interface ImportedProfile {
  readonly elements: ReadonlyArray<ElementInput>;
  readonly right: ImportedRightSide;
  readonly fromVersion: 1 | 2 | 3;
}

const NO_RIGHT: ImportedRightSide = { elements: [], mirror: false, center: NO_CENTER };

/** A document that can't be imported, with a message for the user. */
export class DocumentError extends Error {
  override readonly name = "DocumentError";
}

function exportSide(els: ReadonlyArray<Element>): ReadonlyArray<ExportedElement> {
  return els.map((e, k) => exportElement(e, paramSpecs(e, k === 0)));
}

function exportElement(e: Element, specs: ReadonlyArray<ParamSpec>): ExportedElement {
  const out: Record<string, JSONValue> = { type: e.type };
  if (e.mod !== "") out["modifier"] = e.mod;
  for (const s of specs) out[s.json] = e[s.key];
  if (e.type === "astragal") out["innerFillet"] = e.fi;
  if (!e.cite) out["cite"] = false;
  return out;
}

/**
 * The version 3 document for a profile with its name and both codes, with and without the raised
 * and dropped letters: naming steps (Whelan p. 395) is the only option that changes the code. The
 * right side is written when it mirrors the left or has elements of its own.
 */
export function exportDocument(
  els: ReadonlyArray<Element>,
  right: RightSide,
  name: string,
  codes: CodeVariants,
): ProfileDocument {
  const doc: ProfileDocument = {
    format: "molding-profile",
    version: 3,
    units: "in",
    whelan: { name, codes },
    elements: exportSide(els),
  };
  if (!right.mirror && right.elements.length === 0) return doc;
  return {
    ...doc,
    right: {
      mirror: right.mirror,
      center: exportElement(right.center, centerSpecs(right.center)),
      elements: exportSide(right.elements),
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

function readElement(item: JSONValue, i: number, right: boolean): ElementInput {
  const where = right ? `Right side, element ${i + 1}` : `Element ${i + 1}`;
  if (!isJSONObject(item) || !isElementType(item["type"])) {
    const type = isJSONObject(item) ? JSON.stringify(item["type"] ?? null) : JSON.stringify(item);
    const at = right ? `right side position ${i + 1}` : `position ${i + 1}`;
    throw new DocumentError(`Unknown element type at ${at}: ${type}`);
  }
  return readFields(item, item["type"], i === 0, where);
}

function readFields(
  item: JSONObject,
  type: ElementType,
  innermost: boolean,
  where: string,
): ElementInput & { readonly mod: ShapeModifier } {
  const modifier = item["modifier"];
  const mod: ShapeModifier = allowedModifiers(type).find((m) => m === modifier) ?? "";
  const out: { -readonly [K in keyof ElementInput]: ElementInput[K] } & { mod: ShapeModifier } = {
    type,
    mod,
  };
  for (const s of paramSpecs({ type, mod }, innermost)) {
    const v = readNumber(item, s.json, where);
    if (v !== undefined) out[s.key] = v;
  }
  const cite = readBoolean(item, "cite", where);
  if (cite !== undefined) out.cite = cite;
  if (type === "astragal") out.fi = readBoolean(item, "innerFillet", where) ?? true;
  return out;
}

function readRight(doc: JSONObject): ImportedRightSide {
  const raw = doc["right"];
  if (raw === undefined) return NO_RIGHT;
  if (!isJSONObject(raw)) throw new DocumentError('"right" should be an object.');
  const list = raw["elements"] ?? [];
  if (!Array.isArray(list)) throw new DocumentError('Right side: "elements" should be a list.');
  return {
    elements: (list as ReadonlyArray<JSONValue>).map((item, i) => readElement(item, i, true)),
    mirror: readBoolean(raw, "mirror", "Right side") ?? false,
    center: readCenter(raw["center"]),
  };
}

function readCenter(raw: JSONValue | undefined): Element {
  if (raw === undefined) return NO_CENTER;
  if (!isJSONObject(raw)) throw new DocumentError('Right side: "center" should be an object.');
  const type = raw["type"];
  if (!isElementType(type) || !CENTER_TYPES.includes(type)) {
    throw new DocumentError(`Not an element for the center line: ${JSON.stringify(type ?? null)}`);
  }
  const { mod, w, h } = readFields(raw, type, false, "Center");
  const fresh = patchCenter(NO_CENTER, { type });
  return patchCenter(fresh, { mod, w: w ?? fresh.w, h: h ?? fresh.h });
}

/**
 * Reads a profile document of version 1, 2 or 3. Only `elements` and `right` are read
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
  const elements = items.map((item, i) => readElement(item, i, false));
  if (!v1) return { elements, right: readRight(doc), fromVersion: version >= 3 ? 3 : 2 };
  const quirks = items.map((item, i): V1Quirk | undefined => {
    const o = item as JSONObject;
    const where = `Element ${i + 1}`;
    return o["type"] === "quirk"
      ? { depth: readNumber(o, "depth", where), width: readNumber(o, "width", where) }
      : undefined;
  });
  return { elements: migrateV1(elements, quirks), right: NO_RIGHT, fromVersion: 1 };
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
