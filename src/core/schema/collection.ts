import { attempt } from "../attempt";
import type { JSONValue } from "../json";
import { isJSONArray } from "../json";
import { isJSONObject } from "../json";
import type { ImportedProfile } from "./document";
import type { ProfileDocument } from "./document";
import { DocumentError } from "./document";
import { parseJSON } from "./document";
import { readDocument } from "./document";

/** The `format` every file of several profiles names. */
export const COLLECTION_FORMAT = "molding-profiles";

/** The version of a file of several profiles written and read. */
export const COLLECTION_VERSION = 1;

/** One profile to write to a file of several: its name, when it last changed and its document. */
export interface CollectionEntry {
  readonly name: string;
  /** When the profile last changed, as an ISO 8601 time. */
  readonly updated: string;
  readonly document: ProfileDocument;
}

/** One profile read from a file of several: its name, when it last changed and the profile. */
export interface ImportedEntry {
  readonly name: string;
  /** When the profile last changed, as an ISO 8601 time. */
  readonly updated: string;
  readonly profile: ImportedProfile;
}

/** A file of several profiles as written. */
export interface ProfileCollection {
  readonly format: typeof COLLECTION_FORMAT;
  readonly version: typeof COLLECTION_VERSION;
  readonly profiles: ReadonlyArray<CollectionEntry>;
}

function readTime(value: JSONValue | undefined, where: string): string {
  const ms = typeof value === "string" ? Date.parse(value) : Number.NaN;
  if (Number.isNaN(ms)) throw new DocumentError(`${where}: "updated" should be a date and time.`);
  return new Date(ms).toISOString();
}

function readEntry(item: JSONValue, index: number): ImportedEntry {
  const where = `Profile ${index + 1}`;
  if (!isJSONObject(item)) throw new DocumentError(`${where} should be an object.`);
  const name = item["name"];
  if (typeof name !== "string") throw new DocumentError(`${where}: "name" should be text.`);
  const updated = readTime(item["updated"], where);
  const document = item["document"];
  if (!isJSONObject(document)) {
    throw new DocumentError(`${where}: "document" should be an object.`);
  }
  const profile = attempt(() => readDocument(document), DocumentError);
  if (profile instanceof DocumentError) throw new DocumentError(`${where}: ${profile.message}`);
  return { name, updated, profile };
}

/**
 * Several profiles as one file's JSON text: a header naming the format and version, then each
 * profile's name, when it last changed and its profile document.
 */
export function serializeCollection(entries: ReadonlyArray<CollectionEntry>): string {
  const file: ProfileCollection = {
    format: COLLECTION_FORMAT,
    version: COLLECTION_VERSION,
    profiles: entries.map(({ name, updated, document }) => ({ name, updated, document })),
  };
  return JSON.stringify(file, null, 2);
}

/**
 * Reads a file of several profiles, with each one's time made an ISO 8601 time. Throws a
 * {@link DocumentError} naming the field at fault for anything malformed, a profile document
 * included, so a file is taken whole or not at all.
 */
export function parseCollection(source: string): ReadonlyArray<ImportedEntry> {
  const file = parseJSON(source);
  if (!isJSONObject(file)) throw new DocumentError("A backup should be a JSON object.");
  if (file["format"] !== COLLECTION_FORMAT) {
    throw new DocumentError(`"format" should be "${COLLECTION_FORMAT}".`);
  }
  if (file["version"] !== COLLECTION_VERSION) {
    throw new DocumentError(`"version" should be ${COLLECTION_VERSION}.`);
  }
  const profiles = file["profiles"];
  if (!isJSONArray(profiles)) throw new DocumentError('"profiles" should be a list.');
  return profiles.map(readEntry);
}
