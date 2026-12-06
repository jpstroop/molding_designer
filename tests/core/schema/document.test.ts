import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { analyze } from "../../../src/core/analysis";
import { codeVariants } from "../../../src/core/naming/codes";
import { createElements } from "../../../src/core/element";
import type { ElementInput } from "../../../src/core/element";
import type { NamingOptions } from "../../../src/core/naming/whelan";
import { ONE_SIDED } from "../../../src/core/sides";
import { DEFAULT_NAMING_OPTIONS } from "../../../src/core/naming/whelan";
import type { ProfileDocument } from "../../../src/core/schema/document";
import { DocumentError } from "../../../src/core/schema/document";
import { exportDocument } from "../../../src/core/schema/document";
import { PROFILE_FORMAT } from "../../../src/core/schema/document";
import { parseJSON } from "../../../src/core/schema/document";
import { readDocument } from "../../../src/core/schema/document";
import { NO_CENTER } from "../../../src/core/sides";
import { patchCenter } from "../../../src/core/sides";
import { parseDocument } from "../../../src/core/schema/document";
import { serializeDocument } from "../../../src/core/schema/document";

function exported(
  inputs: ReadonlyArray<ElementInput>,
  opts: NamingOptions = DEFAULT_NAMING_OPTIONS,
): ProfileDocument {
  const els = createElements(inputs);
  const a = analyze(els, opts);
  return exportDocument(els, ONE_SIDED, a.naming.name, codeVariants(els, opts, a));
}

describe("exportDocument", () => {
  it("writes the name, both codes and each element's settings", () => {
    const opts = { ...DEFAULT_NAMING_OPTIONS, grecian: false };
    const doc = exported([{ type: "quirk" }, { type: "ogee", mod: "back", step: 0.0625 }], opts);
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
    expect(serializeDocument(doc)).toContain('\n  "format": "molding-profile"');
  });

  it("writes the code with and without step letters, whichever option is on", () => {
    const steps: ReadonlyArray<ElementInput> = [
      { type: "fillet", w: 0.1875, step: -0.0625 },
      { type: "reverseOgee", w: 0.75, h: 0.5, step: -0.0625 },
      { type: "fillet", w: 0.1875, step: 0.125 },
    ];
    const both = { withSteps: "FRrF", withoutSteps: "FRF" };
    expect(exported(steps).whelan.codes).toEqual(both);
    expect(exported(steps, { ...DEFAULT_NAMING_OPTIONS, stepMods: false }).whelan.codes).toEqual(
      both,
    );
  });

  it("writes the astragal's inner fillet and an uncited fillet", () => {
    const doc = exported([
      { type: "astragal", fi: false },
      { type: "fillet", cite: false },
    ]);
    expect(doc.elements).toEqual([
      { type: "astragal", diameter: 0.25, filletWidth: 0.0625, step: 0, innerFillet: false },
      { type: "fillet", width: 0.125, step: 0, cite: false },
    ]);
  });
});

describe("parseDocument", () => {
  it("round-trips a one-sided export", () => {
    const inputs: ReadonlyArray<ElementInput> = [
      { type: "quirk", h: 0.125, w: 0.03125 },
      { type: "ogee", mod: "back", w: 0.5, h: 0.375 },
      { type: "astragal", mod: "soft", w: 0.25, h: 0.0625, fi: false, step: 0.0625 },
      { type: "fillet", w: 0.125, cite: false },
    ];
    const opts: NamingOptions = { ...DEFAULT_NAMING_OPTIONS, connectives: "every", grecian: false };
    const doc = exported(inputs, opts);
    const back = parseDocument(serializeDocument(doc));
    expect(back.right).toEqual(ONE_SIDED);
    expect(createElements(back.elements)).toEqual(createElements(inputs));
    expect(exported(back.elements, opts).whelan.name).toBe(doc.whelan.name);
  });

  it("drops modifiers it can't use and ignores naming options", () => {
    const r = parseDocument('{"version": 2, "elements": [{"type": "bead", "modifier": "raised"}]}');
    expect(r.elements).toEqual([{ type: "bead", mod: "" }]);
    const astragal = parseDocument('{"version": 2, "elements": [{"type": "astragal"}]}');
    expect(astragal.elements).toEqual([{ type: "astragal", mod: "", fi: true }]);
    const old = parseDocument(
      '{"version": 2, "elements": [], "whelan": {"options": {"connectives": "x", "edge": 1}}}',
    );
    expect(old).toEqual({ elements: [], right: ONE_SIDED });
  });

  it("rejects what it can't read", () => {
    expect(() => parseDocument("{")).toThrow(/not valid JSON/);
    expect(() => parseDocument("[]")).toThrow(/No "elements" array/);
    expect(() => parseDocument('{"elements": 3}')).toThrow(/No "elements" array/);
    expect(() => parseDocument('{"elements": [{"type": "torus"}]}')).toThrow(
      /Unknown element type at position 1: "torus"/,
    );
    expect(() => parseDocument('{"elements": [{}]}')).toThrow(/position 1: null/);
    expect(() => parseDocument('{"elements": [7]}')).toThrow(/position 1: 7/);
    expect(() =>
      parseDocument('{"version": 2, "elements": [{"type": "bead", "width": "wide"}]}'),
    ).toThrow(/Element 1: "width" should be a number/);
    expect(() =>
      parseDocument('{"version": 2, "elements": [{"type": "bead", "cite": 1}]}'),
    ).toThrow(/"cite" should be true or false/);
    expect(() => parseDocument('{"elements": [{"type": "quirk", "width": "x"}]}')).toThrow(
      /"width"/,
    );
  });

  it("writes and reads the right side of a two-sided profile", () => {
    const els = createElements([{ type: "fillet" }]);
    const center = patchCenter(patchCenter(NO_CENTER, { type: "astragal" }), { mod: "soft" });
    const right = { elements: createElements([{ type: "bead" }], 2), mirror: false, center };
    const a = analyze(els, DEFAULT_NAMING_OPTIONS);
    const doc = exportDocument(
      els,
      right,
      a.naming.name,
      codeVariants(els, DEFAULT_NAMING_OPTIONS, a),
    );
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
    const back = parseDocument(serializeDocument(doc));
    expect(back.right).toEqual({
      elements: [{ type: "bead", mod: "", w: 0.25, h: 0.125, step: 0 }],
      mirror: false,
      center,
    });
    const mirrored = exportDocument(els, { ...right, elements: [], mirror: true }, "", {
      withSteps: "",
      withoutSteps: "",
    });
    expect(mirrored.right?.mirror).toBe(true);
    expect(mirrored.right?.elements).toEqual([]);
    const flat = exportDocument(els, { ...right, center: patchCenter(NO_CENTER, { w: 0.5 }) }, "", {
      withSteps: "",
      withoutSteps: "",
    });
    expect(flat.right?.center).toEqual({ type: "fillet", width: 0.5 });
  });

  it("defaults a right side's missing fields and rejects a bad one", () => {
    expect(parseDocument('{"version": 3, "elements": [], "right": {}}').right).toEqual(ONE_SIDED);
    expect(
      parseDocument('{"version": 3, "elements": [], "right": {"center": {"type": "bead"}}}').right
        .center,
    ).toEqual(patchCenter(NO_CENTER, { type: "bead" }));
    expect(
      parseDocument(
        '{"version": 3, "elements": [], "right": {"center": {"type": "fillet", "width": 0, "step": 1}}}',
      ).right.center,
    ).toEqual(NO_CENTER);
    expect(() => parseDocument('{"version": 3, "elements": [], "right": {"center": 1}}')).toThrow(
      /Right side: "center" should be an object/,
    );
    expect(() =>
      parseDocument('{"version": 3, "elements": [], "right": {"center": {"type": "ogee"}}}'),
    ).toThrow(/Not an element for the center line: "ogee"/);
    expect(() => parseDocument('{"version": 3, "elements": [], "right": {"center": {}}}')).toThrow(
      /center line: null/,
    );
    expect(() =>
      parseDocument(
        '{"version": 3, "elements": [], "right": {"center": {"type": "bead", "height": "x"}}}',
      ),
    ).toThrow(/Center: "height" should be a number/);
    expect(() => parseDocument('{"version": 3, "elements": [], "right": 1}')).toThrow(
      /"right" should be an object/,
    );
    expect(() => parseDocument('{"version": 3, "elements": [], "right": {"elements": 1}}')).toThrow(
      /Right side: "elements" should be a list/,
    );
    expect(() =>
      parseDocument('{"version": 3, "elements": [], "right": {"elements": [{"type": "x"}]}}'),
    ).toThrow(/Unknown element type at right side position 1/);
    expect(() =>
      parseDocument('{"version": 3, "elements": [], "right": {"mirror": "yes"}}'),
    ).toThrow(/Right side: "mirror" should be true or false/);
    expect(() =>
      parseDocument(
        '{"version": 3, "elements": [], "right": {"elements": [{"type": "bead", "width": "x"}]}}',
      ),
    ).toThrow(/Right side, element 1: "width" should be a number/);
  });

  it("migrates version 1", () => {
    const v1 = JSON.stringify({
      version: 1,
      elements: [
        { type: "quirk", depth: 0.125, width: 0.25, step: 0.0625 },
        { type: "ovolo", modifier: "dropped", width: 0.375, rise: 0.375, step: 0.125 },
        { type: "fillet", width: 0.125, step: 0.5 },
      ],
    });
    const r = parseDocument(v1);
    expect(r.elements).toEqual([
      { type: "quirk", mod: "", h: 0.125, w: 0.0625, step: 0 },
      { type: "ovolo", mod: "", w: 0.375, h: 0.375, step: -0.0625 },
      { type: "fillet", mod: "", w: 0.125, step: -0.125 },
    ]);
  });
});

describe("parseJSON and readDocument", () => {
  it("parse text and read a parsed document", () => {
    expect(parseJSON('{"a": [1]}')).toEqual({ a: [1] });
    expect(() => parseJSON("{")).toThrow(DocumentError);
    expect(() => parseJSON("{")).toThrow(/^That is not valid JSON: /);
    expect(readDocument({ format: PROFILE_FORMAT, version: 3, elements: [] })).toEqual({
      elements: [],
      right: ONE_SIDED,
    });
    expect(() => readDocument([])).toThrow(/No "elements" array/);
  });
});
