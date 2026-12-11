import { attempt } from "../attempt";
import type { JSONValue } from "../json";
import { isJSONArray } from "../json";
import { isJSONObject } from "../json";
import type { ImportedProfile } from "./document";
import type { ProfileDocument } from "./document";
import { DocumentError } from "./documentError";
import { checkFields } from "./fields";
import { parseJSON } from "./fields";
import { withoutSchemaKey } from "./fields";
import { readDocument } from "./document";

/** The `format` every file of several profiles names. */
export const COLLECTION_FORMAT = "molding-profiles";

/** The `$id` of the JSON Schema for a file of several profiles, named by its `$schema` key. */
export const COLLECTION_SCHEMA_ID = "https://jopast.io/dtaw/schemas/molding-profiles.schema.json";

/** The version of a file of several profiles written and read. */
export const COLLECTION_VERSION = 1;

/** One profile to write to a file of several: its name, when it was saved and its document. */
export interface CollectionEntry {
  readonly name: string;
  /** When the profile was last saved, as an ISO 8601 time; `updated` in the file. */
  readonly saved: string;
  readonly document: ProfileDocument;
}

/** One profile read from a file of several: its name, when it was saved and the profile. */
export interface ImportedEntry {
  readonly name: string;
  /** When the profile was last saved, as an ISO 8601 time; `updated` in the file. */
  readonly saved: string;
  readonly document: ImportedProfile;
}

/** A file of several profiles as written. */
export interface ProfileCollection {
  readonly $schema: typeof COLLECTION_SCHEMA_ID;
  readonly format: typeof COLLECTION_FORMAT;
  readonly version: typeof COLLECTION_VERSION;
  readonly profiles: ReadonlyArray<{
    readonly name: string;
    readonly updated: string;
    readonly document: ProfileDocument;
  }>;
}

function readTime(value: JSONValue | undefined, where: string): string {
  const ms = typeof value === "string" ? Date.parse(value) : Number.NaN;
  if (Number.isNaN(ms)) throw new DocumentError(`${where}: "updated" should be a date and time.`);
  return new Date(ms).toISOString();
}

function readEntry(item: JSONValue, index: number): ImportedEntry {
  const where = `Profile ${index + 1}`;
  if (!isJSONObject(item)) throw new DocumentError(`${where} should be an object.`);
  checkFields(item, ["name", "updated", "document"], where);
  const name = item["name"];
  if (typeof name !== "string") throw new DocumentError(`${where}: "name" should be text.`);
  const saved = readTime(item["updated"], where);
  const document = item["document"];
  if (!isJSONObject(document)) {
    throw new DocumentError(`${where}: "document" should be an object.`);
  }
  const profile = attempt(() => readDocument(document), DocumentError);
  if (profile instanceof DocumentError) throw new DocumentError(`${where}: ${profile.message}`);
  return { name, saved, document: profile };
}

/**
 * Several profiles as one file's JSON text: a header naming its JSON Schema, format and version,
 * then each profile's name, when it last changed and its profile document.
 */
export function serializeCollection(entries: ReadonlyArray<CollectionEntry>): string {
  const file: ProfileCollection = {
    $schema: COLLECTION_SCHEMA_ID,
    format: COLLECTION_FORMAT,
    version: COLLECTION_VERSION,
    profiles: entries.map(({ name, saved, document }) => ({ name, updated: saved, document })),
  };
  return JSON.stringify(file, null, 2);
}

/**
 * Reads a file of several profiles, with each one's time made an ISO 8601 time, allowing the
 * `$schema` key it starts with. Throws a {@link DocumentError} naming the field at fault for
 * anything malformed or unknown, a profile document included, so a file is taken whole or not at
 * all.
 */
export function parseCollection(source: string): ReadonlyArray<ImportedEntry> {
  const parsed = parseJSON(source);
  if (!isJSONObject(parsed)) throw new DocumentError("A backup should be a JSON object.");
  const file = withoutSchemaKey(parsed);
  if (file["format"] !== COLLECTION_FORMAT) {
    throw new DocumentError(`"format" should be "${COLLECTION_FORMAT}".`);
  }
  if (file["version"] !== COLLECTION_VERSION) {
    throw new DocumentError(`"version" should be ${COLLECTION_VERSION}.`);
  }
  checkFields(file, ["format", "version", "profiles"], undefined);
  const profiles = file["profiles"];
  if (!isJSONArray(profiles)) throw new DocumentError('"profiles" should be a list.');
  return profiles.map(readEntry);
}
