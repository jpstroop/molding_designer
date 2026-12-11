/** A JSON value whose shape isn't known in advance. */
export type JSONValue = string | number | boolean | null | JSONObject | JSONArray;

/** A JSON object with string keys. */
export interface JSONObject {
  readonly [key: string]: JSONValue;
}

/** A JSON array. */
export type JSONArray = ReadonlyArray<JSONValue>;

/** Narrows a JSON value to an object (not an array or null). */
export function isJSONObject(value: JSONValue | undefined): value is JSONObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Narrows a JSON value to an array. */
export function isJSONArray(value: JSONValue | undefined): value is JSONArray {
  return Array.isArray(value);
}

/**
 * True when a value is JSON: text, a number, true or false, null, or a list or plain object of JSON
 * values. Any number passes, since `JSON.parse` reads one too large for a double as `Infinity`; the
 * readers of each field check it is finite. Nesting of any depth is checked without recursion.
 */
export function isJSONValue(value: unknown): value is JSONValue {
  const pending: Array<unknown> = [value];
  while (pending.length > 0) {
    const item = pending.pop();
    if (
      item === null ||
      typeof item === "string" ||
      typeof item === "number" ||
      typeof item === "boolean"
    ) {
      continue;
    }
    if (Array.isArray(item)) {
      for (const entry of item) pending.push(entry);
    } else if (typeof item === "object" && Object.getPrototypeOf(item) === Object.prototype) {
      for (const entry of Object.values(item)) pending.push(entry);
    } else {
      return false;
    }
  }
  return true;
}

/** A value known to be JSON, such as `JSON.parse` returns; throws a `TypeError` when it isn't. */
export function asJSONValue(value: unknown): JSONValue {
  if (!isJSONValue(value)) throw new TypeError("Not a JSON value.");
  return value;
}
