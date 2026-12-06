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
