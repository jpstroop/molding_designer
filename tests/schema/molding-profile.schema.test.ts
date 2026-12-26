import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ProfileElementInput } from "../../src/core/element";
import type { ElementType } from "../../src/core/elementType";
import type { ShapeModifier } from "../../src/core/modifier";
import { ELEMENT_TYPES } from "../../src/core/elementType";
import { createElement } from "../../src/core/element";
import { createElements } from "../../src/core/element";
import { DocumentError } from "dtaw-common/core";
import type { JSONObject } from "dtaw-common/core";
import type { JSONValue } from "dtaw-common/core";
import type { ImportedProfile } from "../../src/core/document/document";
import { PROFILE_SCHEMA_ID } from "../../src/core/document/document";
import { parseJSON } from "../../src/core/document/fields";
import { parseDocument } from "../../src/core/document/document";
import type { CenterType } from "../../src/core/elementType";
import type { RightSide } from "../../src/core/sides";
import { CENTER_ID } from "../../src/core/sides";
import { CENTER_TYPES } from "../../src/core/elementType";
import { NO_CENTER } from "../../src/core/sides";
import { ONE_SIDED } from "../../src/core/sides";
import { patchCenter } from "../../src/core/sides";
import { SAMPLE } from "../../src/ui/state/sample";
import type { ProfileSides } from "../../src/ui/state/profileDescription";
import { describeProfile } from "../../src/ui/state/profileDescription";
import { NAMING_CASES } from "../support/namingFixtures";
import { SCHEMAS } from "../support/schemas";
import { objectAt } from "../support/schemas";
import { profileErrors } from "../support/schemas";
import { withDefaults } from "../support/schemas";
import { TYPE_INFO } from "../../src/core/elementType";
import { hasSweep } from "../../src/core/sweep";

function written(profile: ProfileSides): JSONValue {
  return parseJSON(describeProfile(profile).json);
}

function oneSided(inputs: ReadonlyArray<ProfileElementInput>): JSONValue {
  return written({ left: createElements(inputs), right: ONE_SIDED });
}

function imported(d: JSONValue): ImportedProfile {
  return parseDocument(JSON.stringify(d));
}

function doc(fields: JSONObject): JSONObject {
  return { format: "molding-profile", version: 3, ...fields };
}

function variants(type: ElementType): ReadonlyArray<ProfileElementInput> {
  const mods: ReadonlyArray<ShapeModifier | undefined> = [undefined, ...TYPE_INFO[type].modifiers];
  return mods.flatMap((mod) => [
    { type, mod, step: -0.0625 },
    ...(hasSweep({ type, mod }) ? [{ type, mod, step: 0, sweep: 62.5 }] : []),
    { type, mod, step: 0.125, cite: false, ...(type === "astragal" ? { innerFillet: false } : {}) },
  ]);
}

const center = (type: CenterType, mod?: ShapeModifier): RightSide => ({
  elements: [],
  mirror: true,
  center: patchCenter(patchCenter(NO_CENTER, { type }), { mod }),
});

describe("schema/molding-profile.schema.json, the profile schema", () => {
  it("has the $id the app writes", () => {
    expect(SCHEMAS.profile.$id).toBe(PROFILE_SCHEMA_ID);
  });

  it("accepts the sample, every naming fixture and a hand-written document", () => {
    const docs = [
      written(SAMPLE),
      ...NAMING_CASES.map((c) => oneSided(c.elements)),
      doc({ elements: [] }),
      doc({ elements: [{ type: "bead" }], right: {} }),
      doc({
        $schema: "https://example.com/another.json",
        units: "in",
        whelan: { name: "BEAD", codes: { withSteps: "B", withoutSteps: "B" } },
        elements: [{ type: "astragal", innerFillet: false }],
        right: { center: { type: "astragal", modifier: "soft", innerFillet: true } },
      }),
    ];
    for (const d of docs) {
      expect(profileErrors(d)).toEqual([]);
      expect(() => imported(d)).not.toThrow();
    }
  });

  it.each(ELEMENT_TYPES)(
    "accepts what the app writes for each %s, with each modifier it takes",
    (type) => {
      const inputs = variants(type);
      const d = oneSided([{ type: "fillet" }, ...inputs]);
      expect(profileErrors(d)).toEqual([]);
      expect(createElements(imported(d).left)).toEqual(
        createElements([{ type: "fillet" }, ...inputs]),
      );
    },
  );

  it("accepts a one-sided, mirrored and two-sided profile, with every center element", () => {
    const left = createElements([{ type: "quirk" }, { type: "ogee", mod: "lying" }]);
    const right: ReadonlyArray<RightSide> = [
      ONE_SIDED,
      { ...ONE_SIDED, mirror: true },
      { ...ONE_SIDED, elements: createElements([{ type: "bead" }, { type: "cove" }], 3) },
      ...CENTER_TYPES.map((type) => center(type)),
      center("astragal", "soft"),
      center("fillet"),
      { ...center("fillet"), center: patchCenter(NO_CENTER, { w: 0.5 }) },
    ];
    for (const r of right) {
      const d = written({ left, right: r });
      expect(profileErrors(d)).toEqual([]);
      expect(imported(d).right.center).toEqual(r.center);
    }
  });

  it("names the defaults the importer uses for every element type", () => {
    for (const type of ELEMENT_TYPES) {
      const filled = objectAt(withDefaults(doc({ elements: [{ type }] })), "elements", 0);
      const made = objectAt(oneSided([{ type }]), "elements", 0);
      const sweep = hasSweep({ type, mod: undefined })
        ? { sweep: createElement({ type }, 1).sweep }
        : {};
      expect(filled).toEqual({ ...made, ...sweep, cite: true });
    }
  });

  it("names the defaults the importer uses for the right side and its center", () => {
    expect(objectAt(withDefaults(doc({ elements: [], right: {} })), "right")).toEqual({
      mirror: false,
      elements: [],
      center: { type: "fillet", width: 0 },
    });
    for (const type of CENTER_TYPES) {
      const right = { center: { type } };
      const filled = objectAt(withDefaults(doc({ elements: [], right })), "right", "center");
      const made = objectAt(written({ left: [], right: center(type) }), "right", "center");
      expect(filled).toEqual(made);
      expect(imported(doc({ elements: [], right })).right.center).toEqual(
        patchCenter(NO_CENTER, { type }),
      );
    }
    expect(createElement({ type: "fillet", w: 0 }, CENTER_ID)).toEqual(NO_CENTER);
  });

  const rejected: ReadonlyArray<readonly [string, JSONValue]> = [
    ["a $schema that isn't text", doc({ $schema: 3, elements: [] })],
    ["no elements", doc({})],
    ["elements that aren't a list", doc({ elements: 3 })],
    ["an element that isn't an object", doc({ elements: [7] })],
    ["an element without a type", doc({ elements: [{}] })],
    ["an unknown element type", doc({ elements: [{ type: "torus" }] })],
    ["a type that isn't text", doc({ elements: [{ type: 1 }] })],
    ["a width that isn't a number", doc({ elements: [{ type: "bead", width: "wide" }] })],
    ["a width of null", doc({ elements: [{ type: "fillet", width: null }] })],
    ["a rise that isn't a number", doc({ elements: [{ type: "bevel", rise: "x" }] })],
    ["a quirk's depth that isn't a number", doc({ elements: [{ type: "quirk", depth: "x" }] })],
    [
      "a quirk's bottom width that isn't a number",
      doc({ elements: [{ type: "quirk", bottomWidth: [] }] }),
    ],
    [
      "a scotia's inner rise that isn't a number",
      doc({ elements: [{ type: "scotia", innerRise: "x" }] }),
    ],
    [
      "an astragal's diameter that isn't a number",
      doc({ elements: [{ type: "astragal", diameter: "x" }] }),
    ],
    [
      "an astragal's inner fillet that isn't true or false",
      doc({ elements: [{ type: "astragal", innerFillet: 1 }] }),
    ],
    ["a step that isn't a number", doc({ elements: [{ type: "cove", step: "up" }] })],
    ["a cite that isn't true or false", doc({ elements: [{ type: "fillet", cite: 1 }] })],
    ["a right side that isn't an object", doc({ elements: [], right: 1 })],
    ["right elements that aren't a list", doc({ elements: [], right: { elements: 1 } })],
    ["a mirror that isn't true or false", doc({ elements: [], right: { mirror: "yes" } })],
    [
      "an unknown type on the right side",
      doc({ elements: [], right: { elements: [{ type: "x" }] } }),
    ],
    [
      "a right side width that isn't a number",
      doc({ elements: [], right: { elements: [{ type: "bead", width: "x" }] } }),
    ],
    ["a center that isn't an object", doc({ elements: [], right: { center: 1 } })],
    ["a center without a type", doc({ elements: [], right: { center: {} } })],
    [
      "a center element that isn't symmetric",
      doc({ elements: [], right: { center: { type: "ogee" } } }),
    ],
    ["a center bevel", doc({ elements: [], right: { center: { type: "bevel" } } })],
    [
      "a center height that isn't a number",
      doc({ elements: [], right: { center: { type: "bead", height: "x" } } }),
    ],
    [
      "a center fillet width that isn't a number",
      doc({ elements: [], right: { center: { type: "fillet", width: "x" } } }),
    ],
    ["no format", { version: 3, elements: [] }],
    ["another format", doc({ format: "molding-profiles", elements: [] })],
    ["no version", { format: "molding-profile", elements: [] }],
    ["an older version", doc({ version: 2, elements: [] })],
    ["a version that isn't a number", doc({ version: "3", elements: [] })],
    ["a document that isn't an object", []],
    ["an unknown field at the top", doc({ elements: [], listedUnder: "Ogees" })],
    ["units other than inches", doc({ units: "mm", elements: [] })],
    ["a whelan naming that isn't an object", doc({ whelan: "QOB", elements: [] })],
    ["an unknown whelan field", doc({ whelan: { options: {} }, elements: [] })],
    ["a whelan name that isn't text", doc({ whelan: { name: 1 }, elements: [] })],
    ["whelan codes that aren't an object", doc({ whelan: { codes: "QOB" }, elements: [] })],
    ["an unknown whelan code", doc({ whelan: { codes: { plain: "Q" } }, elements: [] })],
    ["a whelan code that isn't text", doc({ whelan: { codes: { withSteps: 1 } }, elements: [] })],
    ["an unknown element field", doc({ elements: [{ type: "bead", widht: 0.25 }] })],
    ["a field from another type", doc({ elements: [{ type: "fillet", rise: 0.25 }] })],
    ["a sweep of 0", doc({ elements: [{ type: "cove", sweep: 0 }] })],
    ["a sweep over 90", doc({ elements: [{ type: "scotia", sweep: 91 }] })],
    ["a sweep that isn't a number", doc({ elements: [{ type: "ovolo", sweep: "60" }] })],
    ["a sweep on an ogee", doc({ elements: [{ type: "ogee", sweep: 60 }] })],
    [
      "a sweep on a lying reverse ogee",
      doc({ elements: [{ type: "reverseOgee", modifier: "lying", sweep: 60 }] }),
    ],
    [
      "a sweep on the center element",
      doc({ elements: [], right: { center: { type: "bead", sweep: 60 } } }),
    ],
    ["an inner fillet on a bead", doc({ elements: [{ type: "bead", innerFillet: true }] })],
    ["a modifier the type can't take", doc({ elements: [{ type: "bead", modifier: "back" }] })],
    ["a modifier on a fillet", doc({ elements: [{ type: "fillet", modifier: "soft" }] })],
    ["an unknown modifier", doc({ elements: [{ type: "ogee", modifier: "raised" }] })],
    ["a modifier that isn't text", doc({ elements: [{ type: "ogee", modifier: 1 }] })],
    ["an unknown right side field", doc({ elements: [], right: { left: [] } })],
    ["a center step", doc({ elements: [], right: { center: { type: "bead", step: 0 } } })],
    ["a center cite", doc({ elements: [], right: { center: { type: "fillet", cite: true } } })],
    [
      "an unknown center field",
      doc({ elements: [], right: { center: { type: "flute", rise: 1 } } }),
    ],
    [
      "a center modifier the type can't take",
      doc({ elements: [], right: { center: { type: "bead", modifier: "soft" } } }),
    ],
    [
      "a center astragal without its inner fillet",
      doc({ elements: [], right: { center: { type: "astragal", innerFillet: false } } }),
    ],
  ];

  it.each(rejected)("and the importer both reject %s", (_, d) => {
    expect(profileErrors(d)).not.toEqual([]);
    expect(() => imported(d)).toThrow(DocumentError);
  });
});
