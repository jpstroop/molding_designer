import { attempt } from "../attempt";
import { isJSONArray } from "../json";
import { isJSONObject } from "../json";
import { COLLECTION_FORMAT } from "./collection";
import { DocumentError } from "./document";
import { PROFILE_FORMAT } from "./document";
import { parseJSON } from "./document";

/** What a file holds: one profile document, or a file of several profiles. */
export type DocumentKind = "profile" | "collection";

/**
 * What a file's text holds: a file of several profiles by the format it names; one profile by its
 * format, or by an `elements` list for a version 1 document, which names none; otherwise undefined.
 */
export function documentKind(source: string): DocumentKind | undefined {
  const parsed = attempt(() => parseJSON(source), DocumentError);
  if (parsed instanceof DocumentError || !isJSONObject(parsed)) return undefined;
  if (parsed["format"] === COLLECTION_FORMAT) return "collection";
  if (parsed["format"] === PROFILE_FORMAT || isJSONArray(parsed["elements"])) return "profile";
  return undefined;
}
