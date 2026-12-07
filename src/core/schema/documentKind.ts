import { attempt } from "../attempt";
import { isJSONObject } from "../json";
import { COLLECTION_FORMAT } from "./collection";
import { DocumentError } from "./fields";
import { PROFILE_FORMAT } from "./document";
import { parseJSON } from "./fields";

/** What a file holds: one profile document, or a file of several profiles. */
export type DocumentKind = "profile" | "collection";

/**
 * What a file's text holds, by the format it names, with a version number: a file of several
 * profiles or one profile; otherwise undefined. Which versions can be read is the reader's
 * business.
 */
export function documentKind(source: string): DocumentKind | undefined {
  const parsed = attempt(() => parseJSON(source), DocumentError);
  if (parsed instanceof DocumentError || !isJSONObject(parsed)) return undefined;
  if (typeof parsed["version"] !== "number") return undefined;
  if (parsed["format"] === COLLECTION_FORMAT) return "collection";
  if (parsed["format"] === PROFILE_FORMAT) return "profile";
  return undefined;
}
