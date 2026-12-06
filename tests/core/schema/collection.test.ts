import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { COLLECTION_FORMAT } from "../../../src/core/schema/collection";
import { COLLECTION_VERSION } from "../../../src/core/schema/collection";
import { parseCollection } from "../../../src/core/schema/collection";
import { serializeCollection } from "../../../src/core/schema/collection";
import type { ProfileDocument } from "../../../src/core/schema/document";
import { DocumentError } from "../../../src/core/schema/document";
import { ONE_SIDED } from "../../../src/core/sides";

const cove: ProfileDocument = {
  format: "molding-profile",
  version: 3,
  units: "in",
  whelan: { name: "COVE", codes: { withSteps: "C", withoutSteps: "C" } },
  elements: [{ type: "cove", width: 0.5, rise: 0.5, step: 0 }],
};

function file(profiles: unknown): string {
  return JSON.stringify({ format: COLLECTION_FORMAT, version: COLLECTION_VERSION, profiles });
}

describe("serializeCollection", () => {
  it("writes a header, then each profile's name, time and document", () => {
    const text = serializeCollection([
      { name: "Cove", updated: "2026-12-01T10:00:00.000Z", document: cove },
    ]);
    expect(JSON.parse(text)).toEqual({
      format: "molding-profiles",
      version: 1,
      profiles: [{ name: "Cove", updated: "2026-12-01T10:00:00.000Z", document: cove }],
    });
    expect(text).toContain('\n  "format": "molding-profiles"');
  });
});

describe("parseCollection", () => {
  it("reads every profile, making each time an ISO 8601 time", () => {
    const text = serializeCollection([
      { name: "Cove", updated: "2026-12-01T10:00:00Z", document: cove },
    ]);
    expect(parseCollection(text)).toEqual([
      {
        name: "Cove",
        updated: "2026-12-01T10:00:00.000Z",
        profile: {
          elements: [{ type: "cove", mod: "", w: 0.5, h: 0.5, step: 0 }],
          right: ONE_SIDED,
        },
      },
    ]);
    expect(parseCollection(file([]))).toEqual([]);
  });

  it("rejects a malformed file, naming the field at fault", () => {
    const cases: ReadonlyArray<readonly [string, RegExp]> = [
      ["{", /^That is not valid JSON: /],
      ["[]", /^A backup should be a JSON object\.$/],
      ["{}", /^"format" should be "molding-profiles"\.$/],
      [JSON.stringify({ format: COLLECTION_FORMAT, version: 2 }), /^"version" should be 1\.$/],
      [
        JSON.stringify({ format: COLLECTION_FORMAT, version: 1 }),
        /^"profiles" should be a list\.$/,
      ],
      [file([3]), /^Profile 1 should be an object\.$/],
      [file([{ name: 1 }]), /^Profile 1: "name" should be text\.$/],
      [
        file([{ name: "A", updated: "soon" }]),
        /^Profile 1: "updated" should be a date and time\.$/,
      ],
      [file([{ name: "A", updated: 5 }]), /^Profile 1: "updated" should be a date and time\.$/],
      [
        file([{ name: "A", updated: "2026-12-01", document: [] }]),
        /^Profile 1: "document" should be an object\.$/,
      ],
      [
        file([
          { name: "A", updated: "2026-12-01", document: cove },
          { name: "B", updated: "2026-12-01", document: { elements: [{ type: "torus" }] } },
        ]),
        /^Profile 2: Unknown element type at position 1: "torus"$/,
      ],
    ];
    for (const [text, message] of cases) {
      expect(() => parseCollection(text)).toThrow(DocumentError);
      expect(() => parseCollection(text)).toThrow(message);
    }
  });
});
