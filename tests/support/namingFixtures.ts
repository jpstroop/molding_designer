import type { ProfileElementInput } from "../../src/core/element";
import type { ElementType } from "../../src/core/elementType";
import { ELEMENT_TYPES } from "../../src/core/elementType";
import { SHAPE_MODIFIERS } from "../../src/core/modifier";
import type { JSONArray } from "../../src/core/json";
import type { JSONObject } from "../../src/core/json";
import type { JSONValue } from "../../src/core/json";
import { isJSONArray } from "../../src/core/json";
import { isJSONObject } from "../../src/core/json";
import naming from "../fixtures/whelan-naming.json";

/** One naming regression case from tests/fixtures/whelan-naming.json. */
export interface NamingCase {
  readonly expectedCode: string;
  /** The name the designer shows. */
  readonly expectedName: string;
  /** The name as printed in the book, which may use commas and GRECIAN where the designer doesn't. */
  readonly printed: string;
  /** Where in the book the case comes from, with its page. */
  readonly source: string;
  readonly elements: ReadonlyArray<ProfileElementInput>;
}

/** One two-sided naming case: the left side, the center element, and the right side or a mirror. */
export interface TwoSidedNamingCase {
  readonly expectedCode: string;
  /** The name the designer shows. */
  readonly expectedName: string;
  /** The name as printed in the book, which may use commas and GRECIAN where the designer doesn't. */
  readonly printed: string;
  /** Where in the book the case comes from, with its page. */
  readonly source: string;
  readonly left: ReadonlyArray<ProfileElementInput>;
  readonly center: ProfileElementInput;
  readonly mirror: boolean;
  readonly right: ReadonlyArray<ProfileElementInput>;
}

/** Codes that start a profile naming to another code, with the reason they can't name back. */
export interface RoundTripException {
  readonly name: string;
  readonly reason: string;
  readonly codes: ReadonlyArray<string>;
}

const DATA: JSONValue = naming;

function malformed(where: string): never {
  throw new Error(`tests/fixtures/whelan-naming.json: ${where} is malformed.`);
}

function object(value: JSONValue | undefined, where: string): JSONObject {
  return isJSONObject(value) ? value : malformed(where);
}

function only(o: JSONObject, keys: ReadonlyArray<string>, where: string): JSONObject {
  const unknown = Object.keys(o).find((k) => !keys.includes(k));
  if (unknown !== undefined) {
    throw new Error(`tests/fixtures/whelan-naming.json: ${where} has an unknown key "${unknown}".`);
  }
  return o;
}

const ELEMENT_KEYS = ["type", "mod", "step", "w", "h", "r", "cite", "innerFillet"];

function list(value: JSONValue | undefined, where: string): JSONArray {
  return isJSONArray(value) ? value : malformed(where);
}

function text(value: JSONValue | undefined, where: string): string {
  return typeof value === "string" ? value : malformed(where);
}

function flag(value: JSONValue | undefined, where: string): boolean {
  return typeof value === "boolean" ? value : malformed(where);
}

function oneOf<T extends string>(
  options: ReadonlyArray<T>,
  value: JSONValue | undefined,
  where: string,
): T {
  return options.find((o) => o === value) ?? malformed(where);
}

function optionalNumber(o: JSONObject, key: string, where: string): number | undefined {
  const v = o[key];
  return v === undefined || typeof v === "number" ? v : malformed(`${where}.${key}`);
}

function optionalFlag(o: JSONObject, key: string, where: string): boolean | undefined {
  const v = o[key];
  return v === undefined ? undefined : flag(v, `${where}.${key}`);
}

function element(value: JSONValue | undefined, where: string): ProfileElementInput {
  const o = only(object(value, where), ELEMENT_KEYS, where);
  const type: ElementType = oneOf(ELEMENT_TYPES, o["type"], `${where}.type`);
  const mod = o["mod"] === undefined ? undefined : oneOf(SHAPE_MODIFIERS, o["mod"], `${where}.mod`);
  const step = optionalNumber(o, "step", where);
  const w = optionalNumber(o, "w", where);
  const h = optionalNumber(o, "h", where);
  const r = optionalNumber(o, "r", where);
  const cite = optionalFlag(o, "cite", where);
  const innerFillet = optionalFlag(o, "innerFillet", where);
  return {
    type,
    ...(mod === undefined ? {} : { mod }),
    ...(step === undefined ? {} : { step }),
    ...(w === undefined ? {} : { w }),
    ...(h === undefined ? {} : { h }),
    ...(r === undefined ? {} : { r }),
    ...(cite === undefined ? {} : { cite }),
    ...(innerFillet === undefined ? {} : { innerFillet }),
  };
}

function elements(value: JSONValue | undefined, where: string): ReadonlyArray<ProfileElementInput> {
  return list(value, where).map((e, i) => element(e, `${where}[${i}]`));
}

const FILE = only(
  object(DATA, "the file"),
  ["description", "cases", "twoSidedCases", "roundTripExceptions"],
  "the file",
);

function entries<T>(
  key: string,
  keys: ReadonlyArray<string>,
  read: (o: JSONObject, where: string) => T,
): ReadonlyArray<T> {
  return list(FILE[key], key).map((v, i) => {
    const where = `${key}[${i}]`;
    return read(only(object(v, where), keys, where), where);
  });
}

/** The naming fixtures, read and checked. */
export const NAMING_CASES: ReadonlyArray<NamingCase> = entries(
  "cases",
  ["expectedCode", "expectedName", "printed", "source", "elements"],
  (o, where) => ({
    expectedCode: text(o["expectedCode"], `${where}.expectedCode`),
    expectedName: text(o["expectedName"], `${where}.expectedName`),
    printed: text(o["printed"], `${where}.printed`),
    source: text(o["source"], `${where}.source`),
    elements: elements(o["elements"], `${where}.elements`),
  }),
);

/** The two-sided naming fixtures, read and checked. */
export const TWO_SIDED_NAMING_CASES: ReadonlyArray<TwoSidedNamingCase> = entries(
  "twoSidedCases",
  ["expectedCode", "expectedName", "printed", "source", "left", "center", "mirror", "right"],
  (o, where) => ({
    expectedCode: text(o["expectedCode"], `${where}.expectedCode`),
    expectedName: text(o["expectedName"], `${where}.expectedName`),
    printed: text(o["printed"], `${where}.printed`),
    source: text(o["source"], `${where}.source`),
    left: elements(o["left"], `${where}.left`),
    center: element(o["center"], `${where}.center`),
    mirror: flag(o["mirror"], `${where}.mirror`),
    right: elements(o["right"], `${where}.right`),
  }),
);

/** The round-trip exceptions, read and checked. */
export const ROUND_TRIP_EXCEPTIONS: ReadonlyArray<RoundTripException> = entries(
  "roundTripExceptions",
  ["name", "reason", "codes"],
  (o, where) => ({
    name: text(o["name"], `${where}.name`),
    reason: text(o["reason"], `${where}.reason`),
    codes: list(o["codes"], `${where}.codes`).map((c, i) => text(c, `${where}.codes[${i}]`)),
  }),
);

const JOIN = /( with | and |, )/;

function joined(name: string): {
  readonly items: ReadonlyArray<string>;
  readonly joins: ReadonlyArray<string>;
} {
  const parts = name.split(JOIN);
  return {
    items: parts.filter((_, i) => i % 2 === 0),
    joins: parts.filter((_, i) => i % 2 === 1),
  };
}

/**
 * Whether a name as printed in the book differs from the designer's only by the book's two
 * choices the designer doesn't make: commas before the last join where the designer puts a
 * connective, and GRECIAN where it says QUIRK. A name with either choice in it is never the
 * designer's.
 */
export function differsOnlyByStyle(printed: string, shown: string): boolean {
  if (shown.includes("GRECIAN")) return false;
  const p = joined(printed.replaceAll("GRECIAN", "QUIRK"));
  const s = joined(shown);
  return (
    !s.joins.includes(", ") &&
    p.items.length === s.items.length &&
    p.items.every((item, i) => item === s.items[i]) &&
    p.joins.every((j, i) => j === s.joins[i] || (j === ", " && i < p.joins.length - 1))
  );
}
