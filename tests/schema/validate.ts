import { Ajv2020 } from "ajv/dist/2020";
import type { ErrorObject } from "ajv/dist/2020";
import type { JSONObject } from "../../src/core/json";
import type { JSONValue } from "../../src/core/json";
import { isJSONArray } from "../../src/core/json";
import { isJSONObject } from "../../src/core/json";
import profileSchema from "../../schema/molding-profile.schema.json";
import profilesSchema from "../../schema/molding-profiles.schema.json";

/** The two schemas as tracked in `schema/`. */
export const SCHEMAS = { profile: profileSchema, profiles: profilesSchema } as const;

function compiler(useDefaults: boolean): Ajv2020 {
  const ajv = new Ajv2020({
    strict: true,
    allErrors: true,
    useDefaults,
    formats: { "date-time": true },
  });
  ajv.addSchema(profileSchema);
  ajv.addSchema(profilesSchema);
  return ajv;
}

const checking = compiler(false);
const filling = compiler(true);

function messages(errors: ReadonlyArray<ErrorObject> | null | undefined): ReadonlyArray<string> {
  return (errors ?? []).map((e) => `${e.instancePath || "/"} ${e.message ?? e.keyword}`);
}

function check(ajv: Ajv2020, id: string, data: JSONValue): ReadonlyArray<string> {
  const validate = ajv.getSchema(id);
  if (validate === undefined) throw new Error(`No schema ${id}.`);
  return validate(data) ? [] : messages(validate.errors);
}

/** Why a value isn't a valid profile document, one line per error; empty when it is. */
export function profileErrors(data: JSONValue): ReadonlyArray<string> {
  return check(checking, profileSchema.$id, data);
}

/** Why a value isn't a valid backup file, one line per error; empty when it is. */
export function profilesErrors(data: JSONValue): ReadonlyArray<string> {
  return check(checking, profilesSchema.$id, data);
}

/** A valid profile document with every default the schema names filled in. */
export function withDefaults(data: JSONValue): JSONValue {
  const copy = structuredClone(data);
  const errors = check(filling, profileSchema.$id, copy);
  if (errors.length > 0) throw new Error(errors.join("\n"));
  return copy;
}

/** The object at a path of keys and indexes in a JSON value; throws when there is none. */
export function objectAt(
  value: JSONValue | undefined,
  ...path: ReadonlyArray<string | number>
): JSONObject {
  const [key, ...rest] = path;
  if (key === undefined) {
    if (!isJSONObject(value)) throw new Error("Not an object.");
    return value;
  }
  if (typeof key === "number") {
    return objectAt(isJSONArray(value) ? value[key] : undefined, ...rest);
  }
  return objectAt(isJSONObject(value) ? value[key] : undefined, ...rest);
}
