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
 * True when a value is JSON: text, a finite number, true or false, null, or a list or plain object
 * of JSON values.
 */
export function isJSONValue(value: unknown): value is JSONValue {
  if (value === null || typeof value === "string" || typeof value === "boolean") return true;
  if (typeof value === "number") return Number.isFinite(value);
  if (Array.isArray(value)) return value.every(isJSONValue);
  return (
    typeof value === "object" &&
    Object.getPrototypeOf(value) === Object.prototype &&
    Object.values(value).every(isJSONValue)
  );
}

/** A value known to be JSON, such as `JSON.parse` returns; throws a `TypeError` when it isn't. */
export function asJSONValue(value: unknown): JSONValue {
  if (!isJSONValue(value)) throw new TypeError("Not a JSON value.");
  return value;
}
