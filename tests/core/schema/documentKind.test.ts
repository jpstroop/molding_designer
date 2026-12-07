import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { documentKind } from "../../../src/core/schema/documentKind";

describe("documentKind", () => {
  it("tells a profile from a file of several by its format", () => {
    expect(documentKind('{"format": "molding-profiles", "version": 1}')).toBe("collection");
    expect(documentKind('{"format": "molding-profile", "version": 3}')).toBe("profile");
    expect(documentKind('{"format": "molding-profile", "version": 2}')).toBe("profile");
  });

  it("gives undefined for anything else", () => {
    expect(documentKind("{")).toBeUndefined();
    expect(documentKind("[]")).toBeUndefined();
    expect(documentKind('{"format": "dovetail-design", "version": 1}')).toBeUndefined();
    expect(documentKind('{"format": "molding-profile"}')).toBeUndefined();
    expect(documentKind('{"format": "molding-profiles", "version": "1"}')).toBeUndefined();
    expect(documentKind('{"version": 1, "elements": []}')).toBeUndefined();
  });
});
