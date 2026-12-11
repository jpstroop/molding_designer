import type { ProfileElement } from "../element";
import type { ProfileElementInput } from "../element";
import type { ElementType } from "../element";
import type { ShapeModifier } from "../element";
import { allowedModifiers } from "../element";
import { ELEMENT_TYPES } from "../element";
import { TYPE_INFO } from "../element";
import type { JSONObject } from "../json";
import type { JSONValue } from "../json";
import { isJSONObject } from "../json";
import type { CodeVariants } from "../naming/codes";
import type { RightSide } from "../sides";
import type { Side } from "../sides";
import { isCenterType } from "../sides";
import { NO_CENTER } from "../sides";
import { patchCenter } from "../sides";
import type { ParamKey } from "../params";
import type { ParamSpec } from "../params";
import { centerSpecs } from "../params";
import { paramSpecs } from "../params";
import { DocumentError } from "./documentError";
import { checkFields } from "./fields";
import { parseJSON } from "./fields";
import { readBoolean } from "./fields";
import { readList } from "./fields";
import { readNumber } from "./fields";
import { readObject } from "./fields";
import { checkText } from "./fields";
import { withoutSchemaKey } from "./fields";

/** The `format` every profile document names. */
export const PROFILE_FORMAT = "molding-profile";

/** The version of a profile document written and read. */
export const PROFILE_VERSION = 3;

/** The `$id` of the JSON Schema for a profile document, named by `$schema` in each file written. */
export const PROFILE_SCHEMA_ID = "https://jopast.io/dtaw/schemas/molding-profile.schema.json";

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
 * The JSON document: what the tool needs to rebuild the profile,
 * plus its name and code for people reading the file. `right` appears only for a profile with
 * something on its right side.
 */
export interface ProfileDocument {
  readonly format: typeof PROFILE_FORMAT;
  readonly version: typeof PROFILE_VERSION;
  readonly units: "in";
  readonly whelan: WhelanNaming;
  readonly elements: ReadonlyArray<ExportedElement>;
  readonly right?: ExportedRightSide;
}

/** An imported right side, before its elements get ids; the center element has its own. */
export interface ImportedRightSide {
  readonly elements: ReadonlyArray<ProfileElementInput>;
  readonly mirror: boolean;
  readonly center: ProfileElement;
}

/** What an import yields: both sides; everything else is recomputed. */
export interface ImportedProfile {
  readonly left: ReadonlyArray<ProfileElementInput>;
  readonly right: ImportedRightSide;
}

const NO_RIGHT: ImportedRightSide = { elements: [], mirror: false, center: NO_CENTER };

function exportSide(elements: ReadonlyArray<ProfileElement>): ReadonlyArray<ExportedElement> {
  return elements.map((e, k) => exportElement(e, paramSpecs(e, { innermost: k === 0 })));
}

function exportElement(e: ProfileElement, specs: ReadonlyArray<ParamSpec>): ExportedElement {
  const out: Record<string, JSONValue> = { type: e.type };
  if (e.mod !== "") out["modifier"] = e.mod;
  for (const s of specs) out[s.json] = e[s.key];
  if (e.type === "astragal") out["innerFillet"] = e.innerFillet;
  if (!e.cite) out["cite"] = false;
  return out;
}

/**
 * The document for a profile with its name and both codes, with and without the raised
 * and dropped letters: naming steps (Whelan p. 395) is the only option that changes the code. The
 * right side is written when it mirrors the left or has elements of its own.
 */
export function exportDocument(
  left: ReadonlyArray<ProfileElement>,
  right: RightSide,
  name: string,
  codes: CodeVariants,
): ProfileDocument {
  const doc: ProfileDocument = {
    format: PROFILE_FORMAT,
    version: PROFILE_VERSION,
    units: "in",
    whelan: { name, codes },
    elements: exportSide(left),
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

function readModifier(item: JSONObject, type: ElementType, where: string): ShapeModifier {
  const v = item["modifier"];
  if (v === undefined) return "";
  if (typeof v !== "string") throw new DocumentError(`${where}: "modifier" should be text.`);
  const mod = allowedModifiers(type).find((m) => m === v);
  if (mod !== undefined) return mod;
  const name = TYPE_INFO[type].name.toLowerCase();
  const article = /^[aeiou]/.test(name) ? "an" : "a";
  throw new DocumentError(`${where}: ${article} ${name} can't be ${JSON.stringify(v)}.`);
}

type Shape = ProfileElementInput & { readonly mod: ShapeModifier };

function readShape(
  item: JSONObject,
  type: ElementType,
  where: string,
  specsFor: (e: Pick<ProfileElement, "type" | "mod">) => ReadonlyArray<ParamSpec>,
  more: ReadonlyArray<string>,
): Shape {
  const mod = readModifier(item, type, where);
  const specs = specsFor({ type, mod });
  const astragal = type === "astragal" ? ["innerFillet"] : [];
  checkFields(item, ["type", "modifier", ...specs.map((s) => s.json), ...astragal, ...more], where);
  const values: Partial<Record<ParamKey, number>> = Object.fromEntries(
    specs.flatMap((s) => {
      const v = readNumber(item, s.json, where);
      return v === undefined ? [] : [[s.key, v]];
    }),
  );
  return { type, mod, ...values };
}

function readElement(item: JSONValue, i: number, side: Side): ProfileElementInput {
  const where = side === "right" ? `Right side, element ${i + 1}` : `Element ${i + 1}`;
  if (!isJSONObject(item) || !isElementType(item["type"])) {
    const type = isJSONObject(item) ? JSON.stringify(item["type"] ?? null) : JSON.stringify(item);
    const at = side === "right" ? `right side position ${i + 1}` : `position ${i + 1}`;
    throw new DocumentError(`Unknown element type at ${at}: ${type}`);
  }
  const type = item["type"];
  const shape = readShape(item, type, where, (e) => paramSpecs(e, { innermost: i === 0 }), [
    "cite",
  ]);
  const cite = readBoolean(item, "cite", where);
  return {
    ...shape,
    ...(cite === undefined ? {} : { cite }),
    ...(type === "astragal"
      ? { innerFillet: readBoolean(item, "innerFillet", where) ?? true }
      : {}),
  };
}

function readRight(doc: JSONObject): ImportedRightSide {
  const raw = readObject(doc["right"], '"right" should be an object.');
  if (raw === undefined) return NO_RIGHT;
  checkFields(raw, ["mirror", "center", "elements"], "Right side");
  const list = readList(raw["elements"] ?? [], 'Right side: "elements" should be a list.');
  return {
    elements: list.map((item, i) => readElement(item, i, "right")),
    mirror: readBoolean(raw, "mirror", "Right side") ?? false,
    center: readCenter(raw["center"]),
  };
}

function readCenter(value: JSONValue | undefined): ProfileElement {
  const raw = readObject(value, 'Right side: "center" should be an object.');
  if (raw === undefined) return NO_CENTER;
  const type = raw["type"];
  if (!isElementType(type) || !isCenterType(type)) {
    throw new DocumentError(`Not an element for the center line: ${JSON.stringify(type ?? null)}`);
  }
  const { mod, w, h } = readShape(raw, type, "Center", centerSpecs, []);
  if (readBoolean(raw, "innerFillet", "Center") === false) {
    throw new DocumentError(
      'Center: an astragal on the center line has both fillets, so "innerFillet" should be true.',
    );
  }
  const fresh = patchCenter(NO_CENTER, { type });
  return patchCenter(fresh, { mod, w: w ?? fresh.w, h: h ?? fresh.h });
}

function readWhelan(value: JSONValue | undefined): void {
  const raw = readObject(value, '"whelan" should be an object.');
  if (raw === undefined) return;
  checkFields(raw, ["name", "codes"], "Whelan naming");
  checkText(raw, "name", "Whelan naming");
  const codes = readObject(raw["codes"], 'Whelan naming: "codes" should be an object.');
  if (codes === undefined) return;
  checkFields(codes, ["withSteps", "withoutSteps"], "Whelan codes");
  checkText(codes, "withSteps", "Whelan codes");
  checkText(codes, "withoutSteps", "Whelan codes");
}

const DOCUMENT_FIELDS = ["format", "version", "units", "whelan", "elements", "right"];

/**
 * Reads a parsed profile document of the current version, rejecting any other version, unknown
 * fields, fields of the wrong type and modifiers an element can't take. Only `elements` and
 * `right` are kept; the name and codes are recomputed. Throws a {@link DocumentError} with a
 * message for the user when the document can't be read.
 */
export function readDocument(doc: JSONValue): ImportedProfile {
  if (!isJSONObject(doc)) throw new DocumentError("A profile should be a JSON object.");
  if (doc["format"] !== PROFILE_FORMAT) {
    throw new DocumentError(`"format" should be "${PROFILE_FORMAT}".`);
  }
  const version = doc["version"];
  if (typeof version !== "number") {
    throw new DocumentError(`"version" should be ${PROFILE_VERSION}.`);
  }
  if (version !== PROFILE_VERSION) {
    throw new DocumentError(
      `This profile file is version ${version}; only version ${PROFILE_VERSION} can be opened.`,
    );
  }
  checkFields(doc, DOCUMENT_FIELDS, undefined);
  if (doc["units"] !== undefined && doc["units"] !== "in") {
    throw new DocumentError('"units" should be "in".');
  }
  readWhelan(doc["whelan"]);
  const list = readList(doc["elements"], '"elements" should be a list.');
  return { left: list.map((item, i) => readElement(item, i, "left")), right: readRight(doc) };
}

/**
 * Reads a profile file's text, as {@link readDocument} does, allowing the `$schema` key a file
 * starts with.
 */
export function parseDocument(text: string): ImportedProfile {
  const parsed = parseJSON(text);
  return readDocument(isJSONObject(parsed) ? withoutSchemaKey(parsed) : parsed);
}

/**
 * Serializes a document as the tool exports it: two-space indented JSON, starting with a `$schema`
 * key naming its JSON Schema.
 */
export function serializeDocument(doc: ProfileDocument): string {
  return JSON.stringify({ $schema: PROFILE_SCHEMA_ID, ...doc }, null, 2);
}
