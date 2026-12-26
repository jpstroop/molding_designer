import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { DocumentError } from "dtaw-common/core";
import { analyze } from "../../../src/core/analysis";
import { codeVariants } from "../../../src/core/naming/codes";
import { createElement } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import type { ProfileElementInput } from "../../../src/core/element";
import type { ElementType } from "../../../src/core/elementType";
import { ELEMENT_TYPES } from "../../../src/core/elementType";
import { CENTER_ID } from "../../../src/core/sides";
import { ONE_SIDED } from "../../../src/core/sides";
import type { ProfileDocument } from "../../../src/core/document/document";
import { exportDocument } from "../../../src/core/document/document";
import { PROFILE_FORMAT } from "../../../src/core/document/document";
import { PROFILE_SCHEMA_ID } from "../../../src/core/document/document";
import { PROFILE_VERSION } from "../../../src/core/document/document";
import { readDocument } from "../../../src/core/document/document";
import { NO_CENTER } from "../../../src/core/sides";
import { patchCenter } from "../../../src/core/sides";
import { parseDocument } from "../../../src/core/document/document";
import { serializeDocument } from "../../../src/core/document/document";

function exported(inputs: ReadonlyArray<ProfileElementInput>): ProfileDocument {
  const left = createElements(inputs);
  const a = analyze(left);
  return exportDocument(left, ONE_SIDED, a.naming.name, codeVariants(left, a));
}

describe("exportDocument", () => {
  it("writes the name, both codes and each element's settings", () => {
    const doc = exported([{ type: "quirk" }, { type: "ogee", mod: "back", step: 0.0625 }]);
    expect(doc).toEqual({
      format: "molding-profile",
      version: 3,
      units: "in",
      whelan: {
        name: "QUIRK and back OGEE",
        codes: { withSteps: "QbO", withoutSteps: "QbO" },
      },
      elements: [
        { type: "quirk", depth: 0.125, bottomWidth: 0.03125, step: 0 },
        { type: "ogee", modifier: "back", width: 0.5, rise: 0.5, step: 0.0625 },
      ],
    });
    const text = serializeDocument(doc);
    expect(
      text.startsWith(`{\n  "$schema": "${PROFILE_SCHEMA_ID}",\n  "format": "molding-profile"`),
    ).toBe(true);
    expect(JSON.parse(text)).toEqual({ $schema: PROFILE_SCHEMA_ID, ...doc });
  });

  it("writes the code with and without step letters", () => {
    const steps: ReadonlyArray<ProfileElementInput> = [
      { type: "fillet", w: 0.1875, step: -0.0625 },
      { type: "reverseOgee", w: 0.75, h: 0.5, step: -0.0625 },
      { type: "fillet", w: 0.1875, step: 0.125 },
    ];
    expect(exported(steps).whelan.codes).toEqual({ withSteps: "FRrF", withoutSteps: "FRF" });
  });

  it("writes each type's settings under its keys, in a fixed order", () => {
    const keys: Readonly<Record<ElementType, ReadonlyArray<string>>> = {
      fillet: ["type", "width", "step"],
      bevel: ["type", "width", "rise", "step"],
      quirk: ["type", "depth", "bottomWidth", "step"],
      ovolo: ["type", "width", "rise", "step"],
      cove: ["type", "width", "rise", "step"],
      ogee: ["type", "width", "rise", "step"],
      reverseOgee: ["type", "width", "rise", "step"],
      bead: ["type", "width", "height", "step"],
      beak: ["type", "width", "height", "step"],
      gothicBead: ["type", "width", "height", "step"],
      flute: ["type", "width", "depth", "step"],
      scotia: ["type", "width", "depth", "innerRise", "step"],
      astragal: ["type", "diameter", "filletWidth", "step", "innerFillet"],
    };
    for (const type of ELEMENT_TYPES) {
      expect(Object.keys(exported([{ type }]).elements[0] ?? {})).toEqual(keys[type]);
    }
  });

  it("writes a sweep after the sizes, only below 90", () => {
    const swept = { sweep: 60 };
    const doc = exported([
      { type: "ovolo", ...swept },
      { type: "scotia", ...swept },
      { type: "ogee", ...swept },
      { type: "reverseOgee", mod: "lying", ...swept },
      { type: "cove", sweep: 90 },
    ]);
    expect(doc.elements.map((e) => Object.keys(e))).toEqual([
      ["type", "width", "rise", "sweep", "step"],
      ["type", "width", "depth", "innerRise", "sweep", "step"],
      ["type", "width", "rise", "step"],
      ["type", "modifier", "width", "rise", "step"],
      ["type", "width", "rise", "step"],
    ]);
    expect(doc.elements[0]?.sweep).toBe(60);
  });

  it("writes the astragal's inner fillet and an uncited fillet", () => {
    const doc = exported([
      { type: "astragal", innerFillet: false },
      { type: "fillet", cite: false },
    ]);
    expect(doc.elements).toEqual([
      { type: "astragal", diameter: 0.25, filletWidth: 0.0625, step: 0, innerFillet: false },
      { type: "fillet", width: 0.125, step: 0, cite: false },
    ]);
  });
});

const V3 = '"format": "molding-profile", "version": 3';

function read(rest: string): ReturnType<typeof parseDocument> {
  return parseDocument(`{${V3}, ${rest}}`);
}

describe("parseDocument", () => {
  it("round-trips a one-sided export", () => {
    const inputs: ReadonlyArray<ProfileElementInput> = [
      { type: "quirk", h: 0.125, w: 0.03125 },
      { type: "ogee", mod: "back", w: 0.5, h: 0.375 },
      { type: "astragal", mod: "soft", w: 0.25, h: 0.0625, innerFillet: false, step: 0.0625 },
      { type: "fillet", w: 0.125, cite: false },
    ];
    const doc = exported(inputs);
    const back = parseDocument(serializeDocument(doc));
    expect(back.right).toEqual(ONE_SIDED);
    expect(createElements(back.left)).toEqual(createElements(inputs));
    expect(exported(back.left).whelan.name).toBe(doc.whelan.name);
  });

  it("reads the naming and units it is given, and recomputes them", () => {
    expect(
      read(
        '"units": "in", "whelan": {"name": "X", "codes": {"withSteps": "X", "withoutSteps": "Y"}}, "elements": []',
      ),
    ).toEqual({ left: [], right: ONE_SIDED });
    expect(read('"whelan": {}, "elements": []')).toEqual({ left: [], right: ONE_SIDED });
    expect(read('"whelan": {"codes": {}}, "elements": []').left).toEqual([]);
    expect(read('"elements": [{"type": "astragal"}]').left).toEqual([
      { type: "astragal", innerFillet: true },
    ]);
  });

  it("allows a $schema key at the top of a file only", () => {
    const bead = { format: PROFILE_FORMAT, version: PROFILE_VERSION, elements: [{ type: "bead" }] };
    const plain = readDocument(bead);
    expect(parseDocument(JSON.stringify({ $schema: PROFILE_SCHEMA_ID, ...bead }))).toEqual(plain);
    expect(parseDocument(JSON.stringify({ $schema: "https://example.com/x", ...bead }))).toEqual(
      plain,
    );
    expect(() => parseDocument(JSON.stringify({ $schema: 3, ...bead }))).toThrow(
      /^"\$schema" should be text\.$/,
    );
    expect(() => readDocument({ $schema: PROFILE_SCHEMA_ID, ...bead })).toThrow(
      /^Unknown field "\$schema"\.$/,
    );
  });

  it("reads a sweep, and takes a file without one as a full 90°", () => {
    const { left } = read(
      '"elements": [{"type": "cove", "width": 0.5, "sweep": 62.5}, {"type": "cove"}, {"type": "cove", "sweep": 90}]',
    );
    expect(left[0]).toMatchObject({ w: 0.5, sweep: 62.5 });
    expect(createElements(left).map((e) => e.sweep)).toEqual([62.5, 90, 90]);
  });

  it("rejects a sweep that can't be drawn or that the element doesn't have", () => {
    const range = /^Element 1: "sweep" should be more than 0 and no more than 90 degrees\.$/;
    for (const sweep of ["0", "-30", "90.5"]) {
      expect(() => read(`"elements": [{"type": "ovolo", "sweep": ${sweep}}]`)).toThrow(range);
    }
    expect(() => read('"elements": [{"type": "ovolo", "sweep": "60"}]')).toThrow(
      /^Element 1: "sweep" should be a number\.$/,
    );
    expect(() => read('"elements": [{"type": "ogee", "sweep": 60}]')).toThrow(
      /^Element 1: unknown field "sweep"\.$/,
    );
    expect(() =>
      read('"elements": [{"type": "reverseOgee", "modifier": "lying", "sweep": 60}]'),
    ).toThrow(/^Element 1: a lying reverse ogee has no "sweep"\.$/);
  });

  it("rejects what it can't read, naming the field at fault", () => {
    const cases: ReadonlyArray<readonly [string, RegExp]> = [
      ["{", /^That is not valid JSON: /],
      ["[]", /^A profile should be a JSON object\.$/],
      [`${"[".repeat(200_000)}${"]".repeat(200_000)}`, /^A profile should be a JSON object\.$/],
      ["1e999", /^A profile should be a JSON object\.$/],
      [
        '{"format": "molding-profile", "version": 1e999, "elements": []}',
        /^This profile file is version Infinity; only version 3 can be opened\.$/,
      ],
      [
        `{${V3}, "elements": [{"type": "bead", "width": 1e999}]}`,
        /^Element 1: "width" should be a number\.$/,
      ],
      ['{"elements": []}', /^"format" should be "molding-profile"\.$/],
      ['{"format": "molding-profile", "elements": []}', /^"version" should be 3\.$/],
      ['{"format": "molding-profile", "version": "3"}', /^"version" should be 3\.$/],
      [
        '{"format": "molding-profile", "version": 2, "elements": []}',
        /^This profile file is version 2; only version 3 can be opened\.$/,
      ],
      [
        '{"format": "molding-profile", "version": 1, "elements": []}',
        /^This profile file is version 1; only version 3 can be opened\.$/,
      ],
      [`{${V3}}`, /^"elements" should be a list\.$/],
      [`{${V3}, "elements": 3}`, /^"elements" should be a list\.$/],
      [`{${V3}, "elements": [], "listedUnder": "x"}`, /^Unknown field "listedUnder"\.$/],
      [`{${V3}, "elements": [], "units": "mm"}`, /^"units" should be "in"\.$/],
      [`{${V3}, "elements": [], "whelan": "QOB"}`, /^"whelan" should be an object\.$/],
      [
        `{${V3}, "elements": [], "whelan": {"options": {}}}`,
        /^Whelan naming: unknown field "options"\.$/,
      ],
      [
        `{${V3}, "elements": [], "whelan": {"name": 1}}`,
        /^Whelan naming: "name" should be text\.$/,
      ],
      [
        `{${V3}, "elements": [], "whelan": {"codes": []}}`,
        /^Whelan naming: "codes" should be an object\.$/,
      ],
      [
        `{${V3}, "elements": [], "whelan": {"codes": {"withSteps": 1}}}`,
        /^Whelan codes: "withSteps" should be text\.$/,
      ],
      [
        `{${V3}, "elements": [], "whelan": {"codes": {"withoutSteps": 1}}}`,
        /^Whelan codes: "withoutSteps" should be text\.$/,
      ],
      [
        `{${V3}, "elements": [], "whelan": {"codes": {"plain": "F"}}}`,
        /^Whelan codes: unknown field "plain"\.$/,
      ],
      [`{${V3}, "elements": [{"type": "torus"}]}`, /^Unknown element type at position 1: "torus"$/],
      [`{${V3}, "elements": [{}]}`, /position 1: null/],
      [`{${V3}, "elements": [7]}`, /position 1: 7/],
      [
        `{${V3}, "elements": [{"type": "fillet"}, {"type": "bead", "widht": 0.25}]}`,
        /^Element 2: unknown field "widht"\.$/,
      ],
      [
        `{${V3}, "elements": [{"type": "fillet", "innerFillet": true}]}`,
        /^Element 1: unknown field "innerFillet"\.$/,
      ],
      [
        `{${V3}, "elements": [{"type": "bead", "width": "wide"}]}`,
        /^Element 1: "width" should be a number\.$/,
      ],
      [
        `{${V3}, "elements": [{"type": "bead", "cite": 1}]}`,
        /^Element 1: "cite" should be true or false\.$/,
      ],
      [
        `{${V3}, "elements": [{"type": "quirk", "depth": "x"}]}`,
        /^Element 1: "depth" should be a number\.$/,
      ],
      [
        `{${V3}, "elements": [{"type": "astragal", "innerFillet": 0}]}`,
        /^Element 1: "innerFillet" should be true or false\.$/,
      ],
      [
        `{${V3}, "elements": [{"type": "bead", "modifier": 1}]}`,
        /^Element 1: "modifier" should be text\.$/,
      ],
      [
        `{${V3}, "elements": [{"type": "bead", "modifier": "back"}]}`,
        /^Element 1: a bead can't be "back"\.$/,
      ],
      [
        `{${V3}, "elements": [{"type": "fillet"}, {"type": "ovolo", "modifier": "raised"}]}`,
        /^Element 2: an ovolo can't be "raised"\.$/,
      ],
      [
        `{${V3}, "elements": [{"type": "reverseOgee", "modifier": "soft"}]}`,
        /^Element 1: a reverse ogee can't be "soft"\.$/,
      ],
    ];
    for (const [text, message] of cases) {
      expect(() => parseDocument(text)).toThrow(DocumentError);
      expect(() => parseDocument(text)).toThrow(message);
    }
  });

  it("writes and reads the right side of a two-sided profile", () => {
    const left = createElements([{ type: "fillet" }]);
    const center = patchCenter(patchCenter(NO_CENTER, { type: "astragal" }), { mod: "soft" });
    const right = { elements: createElements([{ type: "bead" }], 2), mirror: false, center };
    const a = analyze(left);
    const doc = exportDocument(left, right, a.naming.name, codeVariants(left, a));
    expect(doc.right).toEqual({
      mirror: false,
      center: {
        type: "astragal",
        modifier: "soft",
        diameter: 0.25,
        filletWidth: 0.0625,
        innerFillet: true,
      },
      elements: [{ type: "bead", width: 0.25, height: 0.125, step: 0 }],
    });
    expect(Object.keys(doc.right?.center ?? {})).toEqual([
      "type",
      "modifier",
      "diameter",
      "filletWidth",
      "innerFillet",
    ]);
    const back = parseDocument(serializeDocument(doc));
    expect(back.right).toEqual({
      elements: [{ type: "bead", w: 0.25, h: 0.125, step: 0 }],
      mirror: false,
      center,
    });
    const mirrored = exportDocument(left, { ...right, elements: [], mirror: true }, "", {
      withSteps: "",
      withoutSteps: "",
    });
    expect(mirrored.right?.mirror).toBe(true);
    expect(mirrored.right?.elements).toEqual([]);
    const flat = exportDocument(
      left,
      { ...right, center: patchCenter(NO_CENTER, { w: 0.5 }) },
      "",
      {
        withSteps: "",
        withoutSteps: "",
      },
    );
    expect(flat.right?.center).toEqual({ type: "fillet", width: 0.5 });
  });

  it.each([
    ["flute", "depth", 0.25],
    ["bead", "height", 0.25],
    ["gothicBead", "height", 0.0625],
  ] as const)(
    "keeps a center %s's %s as written, even one an edit would stop short of",
    (type, key, h) => {
      const center = `{"type": "${type}", "width": 0.25, "${key}": ${h}}`;
      const opened = read(`"elements": [], "right": {"mirror": true, "center": ${center}}`).right;
      const right = { ...ONE_SIDED, mirror: true, center: opened.center };
      expect(right.center).toEqual(createElement({ type, w: 0.25, h }, CENTER_ID));
      const written = exportDocument([], right, "", { withSteps: "", withoutSteps: "" });
      expect(written.right?.center).toEqual({ type, width: 0.25, [key]: h });
    },
  );

  it("defaults a right side's missing fields and rejects a bad one", () => {
    expect(read('"elements": [], "right": {}').right).toEqual(ONE_SIDED);
    expect(read('"elements": [], "right": {"center": {"type": "bead"}}').right.center).toEqual(
      patchCenter(NO_CENTER, { type: "bead" }),
    );
    expect(
      read('"elements": [], "right": {"center": {"type": "astragal", "innerFillet": true}}').right
        .center,
    ).toEqual(patchCenter(NO_CENTER, { type: "astragal" }));
    const cases: ReadonlyArray<readonly [string, RegExp]> = [
      ['"right": 1', /^"right" should be an object\.$/],
      ['"right": {"left": []}', /^Right side: unknown field "left"\.$/],
      ['"right": {"elements": 1}', /^Right side: "elements" should be a list\.$/],
      ['"right": {"elements": [{"type": "x"}]}', /^Unknown element type at right side position 1/],
      ['"right": {"mirror": "yes"}', /^Right side: "mirror" should be true or false\.$/],
      [
        '"right": {"elements": [{"type": "bead", "width": "x"}]}',
        /^Right side, element 1: "width" should be a number\.$/,
      ],
      [
        '"right": {"elements": [{"type": "bead", "size": 1}]}',
        /^Right side, element 1: unknown field "size"\.$/,
      ],
      ['"right": {"center": 1}', /^Right side: "center" should be an object\.$/],
      ['"right": {"center": {"type": "ogee"}}', /^Not an element for the center line: "ogee"$/],
      ['"right": {"center": {}}', /center line: null/],
      [
        '"right": {"center": {"type": "bead", "height": "x"}}',
        /^Center: "height" should be a number\.$/,
      ],
      [
        '"right": {"center": {"type": "fillet", "width": 0, "step": 1}}',
        /^Center: unknown field "step"\.$/,
      ],
      [
        '"right": {"center": {"type": "fillet", "cite": false}}',
        /^Center: unknown field "cite"\.$/,
      ],
      [
        '"right": {"center": {"type": "bead", "modifier": "soft"}}',
        /^Center: a bead can't be "soft"\.$/,
      ],
      [
        '"right": {"center": {"type": "astragal", "innerFillet": false}}',
        /^Center: an astragal on the center line has both fillets, so "innerFillet" should be true\.$/,
      ],
      [
        '"right": {"center": {"type": "astragal", "innerFillet": 1}}',
        /^Center: "innerFillet" should be true or false\.$/,
      ],
    ];
    for (const [right, message] of cases) {
      expect(() => read(`"elements": [], ${right}`)).toThrow(message);
    }
  });
});

describe("readDocument", () => {
  it("reads a parsed document", () => {
    expect(
      readDocument({ format: PROFILE_FORMAT, version: PROFILE_VERSION, elements: [] }),
    ).toEqual({
      left: [],
      right: ONE_SIDED,
    });
    expect(() => readDocument([])).toThrow(/^A profile should be a JSON object\.$/);
  });
});
