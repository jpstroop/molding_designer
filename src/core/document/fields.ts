import { DocumentError } from "dtaw-common/core";
import { attempt } from "dtaw-common/core";
import type { JSONArray } from "dtaw-common/core";
import type { JSONObject } from "dtaw-common/core";
import type { JSONValue } from "dtaw-common/core";
import { isJSONArray } from "dtaw-common/core";
import { isJSONObject } from "dtaw-common/core";
import { asJSONValue } from "dtaw-common/core";

/**
 * Parses JSON text, throwing a {@link DocumentError} with a message for the user when it isn't
 * JSON.
 */
export function parseJSON(text: string): JSONValue {
  const parsed = attempt((): unknown => JSON.parse(text), SyntaxError);
  if (parsed instanceof SyntaxError) {
    throw new DocumentError(`That is not valid JSON: ${parsed.message}`);
  }
  return asJSONValue(parsed);
}

/**
 * Checks that an object has only the allowed fields, throwing a {@link DocumentError} naming the
 * first one it doesn't know, after `where` when given.
 */
export function checkFields(
  obj: JSONObject,
  allowed: ReadonlyArray<string>,
  where: string | undefined,
): void {
  const unknown = Object.keys(obj).find((key) => !allowed.includes(key));
  if (unknown === undefined) return;
  const field = `unknown field ${JSON.stringify(unknown)}.`;
  throw new DocumentError(where === undefined ? `U${field.slice(1)}` : `${where}: ${field}`);
}

/**
 * A file's object without its `$schema` key, which names the schema it follows for editors and
 * is otherwise ignored: any text, or none. Throws a {@link DocumentError} when it holds anything
 * else.
 */
export function withoutSchemaKey(file: JSONObject): JSONObject {
  const { $schema, ...rest } = file;
  if ($schema !== undefined && typeof $schema !== "string") {
    throw new DocumentError('"$schema" should be text.');
  }
  return rest;
}

/** The number at `key`, or undefined when there is none; throws when it isn't a finite number. */
export function readNumber(item: JSONObject, key: string, where: string): number | undefined {
  const v = item[key];
  if (v === undefined) return undefined;
  if (typeof v !== "number" || !Number.isFinite(v)) {
    throw new DocumentError(`${where}: "${key}" should be a number.`);
  }
  return v;
}

/** The boolean at `key`, or undefined when there is none; throws when it isn't true or false. */
export function readBoolean(obj: JSONObject, key: string, where: string): boolean | undefined {
  const v = obj[key];
  if (v === undefined) return undefined;
  if (typeof v !== "boolean") {
    throw new DocumentError(`${where}: "${key}" should be true or false.`);
  }
  return v;
}

/** Checks that the value at `key`, when there is one, is text. */
export function checkText(obj: JSONObject, key: string, where: string): void {
  const v = obj[key];
  if (v !== undefined && typeof v !== "string") {
    throw new DocumentError(`${where}: "${key}" should be text.`);
  }
}

/** The object given, or undefined when there is none; throws `message` for anything else. */
export function readObject(raw: JSONValue | undefined, message: string): JSONObject | undefined {
  if (raw === undefined || isJSONObject(raw)) return raw;
  throw new DocumentError(message);
}

/** The list given; throws `message` for anything else. */
export function readList(raw: JSONValue | undefined, message: string): JSONArray {
  if (isJSONArray(raw)) return raw;
  throw new DocumentError(message);
}

/**
 * Checks a file's `format` and `version`, throwing a {@link DocumentError} when the format isn't
 * `format`, when the version isn't a number, and with `otherVersion`'s message when it is another
 * version.
 */
export function readHeader(
  file: JSONObject,
  format: string,
  version: number,
  otherVersion: (found: number) => string,
): void {
  if (file["format"] !== format) throw new DocumentError(`"format" should be "${format}".`);
  const found = file["version"];
  if (typeof found !== "number") throw new DocumentError(`"version" should be ${version}.`);
  if (found !== version) throw new DocumentError(otherVersion(found));
}
