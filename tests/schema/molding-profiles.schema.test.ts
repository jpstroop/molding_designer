import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createElements } from "../../src/core/element";
import type { JSONObject } from "../../src/core/json";
import type { JSONValue } from "../../src/core/json";
import { COLLECTION_FORMAT } from "../../src/core/document/collection";
import { COLLECTION_SCHEMA_ID } from "../../src/core/document/collection";
import { parseCollection } from "../../src/core/document/collection";
import { serializeCollection } from "../../src/core/document/collection";
import { DocumentError } from "../../src/core/document/documentError";
import { parseJSON } from "../../src/core/document/fields";
import { CENTER_TYPES } from "../../src/core/elementType";
import { NO_CENTER } from "../../src/core/sides";
import { ONE_SIDED } from "../../src/core/sides";
import { patchCenter } from "../../src/core/sides";
import { SAMPLE } from "../../src/ui/state/designer";
import { describeProfile } from "../../src/ui/state/profileDescription";
import { NAMING_CASES } from "../support/namingFixtures";
import { SCHEMAS } from "../support/schemas";
import { objectAt } from "../support/schemas";
import { profilesErrors } from "../support/schemas";

const UPDATED = "2026-12-01T10:00:00.000Z";

const coveProfile = { left: createElements([{ type: "cove" }]), right: ONE_SIDED };

const cove = objectAt(parseJSON(JSON.stringify(describeProfile(coveProfile).document)));

function backup(profiles: JSONValue): JSONObject {
  return { format: COLLECTION_FORMAT, version: 1, profiles };
}

function entry(fields: JSONObject): JSONObject {
  return { name: "Cove", updated: UPDATED, document: cove, ...fields };
}

describe("schema/molding-profiles.schema.json, the backup schema", () => {
  it("has the $id the app writes", () => {
    expect(SCHEMAS.profiles.$id).toBe(COLLECTION_SCHEMA_ID);
  });

  it("accepts what Back up writes", () => {
    const profiles = [
      { left: SAMPLE.left, right: ONE_SIDED },
      ...NAMING_CASES.map((c) => ({ left: createElements(c.elements), right: ONE_SIDED })),
      { left: createElements([{ type: "bead" }]), right: { ...ONE_SIDED, mirror: true } },
      ...CENTER_TYPES.map((type) => ({
        left: createElements([{ type: "fillet" }]),
        right: {
          ...ONE_SIDED,
          elements: createElements([{ type: "cove" }], 2),
          center: patchCenter(NO_CENTER, { type }),
        },
      })),
    ];
    const text = serializeCollection(
      profiles.map((p, i) => ({
        name: `Profile ${i + 1}`,
        saved: UPDATED,
        document: describeProfile(p).document,
      })),
    );
    expect(profilesErrors(parseJSON(text))).toEqual([]);
    expect(parseCollection(text)).toHaveLength(profiles.length);
    expect(profilesErrors(parseJSON(serializeCollection([])))).toEqual([]);
  });

  const rejected: ReadonlyArray<readonly [string, JSONValue]> = [
    ["a file that isn't an object", []],
    ["a $schema that isn't text", { ...backup([]), $schema: 1 }],
    ["another format", { ...backup([]), format: "molding-profile" }],
    ["another version", { ...backup([]), version: 2 }],
    ["no profiles", { format: COLLECTION_FORMAT, version: 1 }],
    ["profiles that aren't a list", backup({})],
    ["a profile that isn't an object", backup([3])],
    ["a name that isn't text", backup([entry({ name: 1 })])],
    ["no name", backup([{ updated: UPDATED, document: cove }])],
    ["no time", backup([{ name: "Cove", document: cove }])],
    ["a time that isn't text", backup([entry({ updated: 5 })])],
    ["no document", backup([{ name: "Cove", updated: UPDATED }])],
    ["a document that isn't an object", backup([entry({ document: [] })])],
    [
      "a document with an unknown element type",
      backup([entry({ document: { ...cove, elements: [{ type: "torus" }] } })]),
    ],
    [
      "a document with a width that isn't a number",
      backup([entry({ document: { ...cove, elements: [{ type: "cove", width: "x" }] } })]),
    ],
    ["an unknown field at the top", { ...backup([]), exported: "today" }],
    ["an unknown profile field", backup([entry({ note: "x" })])],
    [
      "a document with a $schema of its own",
      backup([entry({ document: { $schema: "x", ...cove } })]),
    ],
    ["an older profile document", backup([entry({ document: { ...cove, version: 2 } })])],
    [
      "a document with an unknown field",
      backup([entry({ document: { ...cove, listedUnder: "x" } })]),
    ],
  ];

  it.each(rejected)("and the importer both reject %s", (_, file) => {
    expect(profilesErrors(file)).not.toEqual([]);
    expect(() => parseCollection(JSON.stringify(file))).toThrow(DocumentError);
  });

  it("can't check that a time is one the importer reads, so only the importer rejects it", () => {
    const file = backup([entry({ updated: "soon" })]);
    expect(profilesErrors(file)).toEqual([]);
    expect(() => parseCollection(JSON.stringify(file))).toThrow(/"updated" should be a date/);
  });
});
