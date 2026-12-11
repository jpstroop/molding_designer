import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { DocumentError } from "../../../src/core/document/documentError";
import { checkFields } from "../../../src/core/document/fields";
import { parseJSON } from "../../../src/core/document/fields";
import { readBoolean } from "../../../src/core/document/fields";
import { readList } from "../../../src/core/document/fields";
import { readNumber } from "../../../src/core/document/fields";
import { readObject } from "../../../src/core/document/fields";
import { readHeader } from "../../../src/core/document/fields";
import { checkText } from "../../../src/core/document/fields";
import { withoutSchemaKey } from "../../../src/core/document/fields";

describe("parseJSON", () => {
  it("parses text, rejecting what isn't JSON", () => {
    expect(parseJSON('{"a": [1]}')).toEqual({ a: [1] });
    expect(() => parseJSON("{")).toThrow(DocumentError);
    expect(() => parseJSON("{")).toThrow(/^That is not valid JSON: /);
  });

  it("passes on numbers too large for a double and nesting of any depth", () => {
    expect(parseJSON("[1e999]")).toEqual([Infinity]);
    const depth = 200_000;
    expect(parseJSON(`${"[".repeat(depth)}${"]".repeat(depth)}`)).toHaveLength(1);
  });
});

describe("checkFields", () => {
  it("names the first field it doesn't know, after where it is", () => {
    expect(() => {
      checkFields({ a: 1, b: 2 }, ["a", "b"], "Here");
    }).not.toThrow();
    expect(() => {
      checkFields({ a: 1, "b c": 2 }, ["a"], "Here");
    }).toThrow(/^Here: unknown field "b c"\.$/);
    expect(() => {
      checkFields({ b: 2 }, [], undefined);
    }).toThrow(/^Unknown field "b"\.$/);
  });
});

describe("withoutSchemaKey", () => {
  it("drops a $schema of any text, and rejects anything else there", () => {
    expect(withoutSchemaKey({ $schema: "", a: 1 })).toEqual({ a: 1 });
    expect(withoutSchemaKey({ a: 1 })).toEqual({ a: 1 });
    expect(() => withoutSchemaKey({ $schema: null })).toThrow(/^"\$schema" should be text\.$/);
  });
});

describe("the field readers", () => {
  it("read a field of the right type, or nothing, and reject anything else", () => {
    expect(readNumber({ n: 1.5 }, "n", "Here")).toBe(1.5);
    expect(readNumber({}, "n", "Here")).toBeUndefined();
    expect(() => readNumber({ n: "1" }, "n", "Here")).toThrow(/^Here: "n" should be a number\.$/);
    expect(readBoolean({ b: false }, "b", "Here")).toBe(false);
    expect(readBoolean({}, "b", "Here")).toBeUndefined();
    expect(() => readBoolean({ b: 0 }, "b", "Here")).toThrow(/should be true or false/);
    expect(() => {
      checkText({ t: "x" }, "t", "Here");
      checkText({}, "t", "Here");
    }).not.toThrow();
    expect(() => {
      checkText({ t: 1 }, "t", "Here");
    }).toThrow(/^Here: "t" should be text\.$/);
    expect(readObject({ a: 1 }, "no")).toEqual({ a: 1 });
    expect(readObject(undefined, "no")).toBeUndefined();
    expect(() => readObject([], "no")).toThrow(/^no$/);
    expect(readList([1], "no")).toEqual([1]);
    expect(() => readList({}, "no")).toThrow(/^no$/);
  });
});

describe("readHeader", () => {
  const other = (found: number): string => `Version ${found} isn't supported.`;

  it("accepts the format and version expected", () => {
    expect(() => {
      readHeader({ format: "kind", version: 2 }, "kind", 2, other);
    }).not.toThrow();
  });

  it("rejects another format, a version that isn't a number, and another version", () => {
    expect(() => {
      readHeader({ format: "other", version: 2 }, "kind", 2, other);
    }).toThrow(/^"format" should be "kind"\.$/);
    expect(() => {
      readHeader({ format: "kind", version: "2" }, "kind", 2, other);
    }).toThrow(/^"version" should be 2\.$/);
    expect(() => {
      readHeader({ format: "kind", version: 1 }, "kind", 2, other);
    }).toThrow(/^Version 1 isn't supported\.$/);
  });
});
