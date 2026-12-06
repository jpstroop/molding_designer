import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { documentKind } from "../../../src/core/schema/documentKind";

describe("documentKind", () => {
  it("tells a profile from a file of several by its format", () => {
    expect(documentKind('{"format": "molding-profiles"}')).toBe("collection");
    expect(documentKind('{"format": "molding-profile"}')).toBe("profile");
  });

  it("takes a document with an elements list for a version 1 profile", () => {
    expect(documentKind('{"version": 1, "elements": []}')).toBe("profile");
  });

  it("gives undefined for anything else", () => {
    expect(documentKind("{")).toBeUndefined();
    expect(documentKind("[]")).toBeUndefined();
    expect(documentKind('{"format": "dovetail-design"}')).toBeUndefined();
    expect(documentKind('{"elements": 3}')).toBeUndefined();
  });
});
