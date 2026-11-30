import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { analyze } from "../../../src/core/analysis";
import { DEFAULT_KIT } from "../../../src/core/cutcheck/kit";
import { createElements } from "../../../src/core/element";
import type { ElementInput } from "../../../src/core/element";
import type { NamingOptions } from "../../../src/core/naming/whelan";
import { DEFAULT_NAMING_OPTIONS } from "../../../src/core/naming/whelan";
import type { ProfileDocument } from "../../../src/core/schema/v2";
import { DocumentError } from "../../../src/core/schema/v2";
import { exportDocument } from "../../../src/core/schema/v2";
import { importErrorMessage } from "../../../src/core/schema/v2";
import { parseDocument } from "../../../src/core/schema/v2";
import { serializeDocument } from "../../../src/core/schema/v2";

function exported(
  inputs: ReadonlyArray<ElementInput>,
  opts: NamingOptions = DEFAULT_NAMING_OPTIONS,
): ProfileDocument {
  const els = createElements(inputs);
  return exportDocument(els, opts, analyze(els, opts, DEFAULT_KIT));
}

describe("exportDocument", () => {
  it("writes the name, code and options, and each element's settings", () => {
    const opts = { ...DEFAULT_NAMING_OPTIONS, left: true };
    const doc = exported([{ type: "quirk" }, { type: "ogee", mod: "back", step: 0.0625 }], opts);
    expect(doc).toEqual({
      format: "molding-profile",
      version: 2,
      units: "in",
      whelan: {
        name: "left QUIRK and back OGEE",
        codes: { withSteps: "left QbO", withoutSteps: "left QbO" },
        options: opts,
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
  it("round-trips a version 2 export", () => {
    const inputs: ReadonlyArray<ElementInput> = [
      { type: "quirk", h: 0.125, w: 0.03125 },
      { type: "ogee", mod: "back", w: 0.5, h: 0.375 },
      { type: "astragal", mod: "soft", w: 0.25, h: 0.0625, fi: false, step: 0.0625 },
      { type: "fillet", w: 0.125, cite: false },
    ];
    const opts: NamingOptions = { ...DEFAULT_NAMING_OPTIONS, connectives: "every", left: true };
    const doc = exported(inputs, opts);
    const back = parseDocument(serializeDocument(doc));
    expect(back.fromVersion).toBe(2);
    expect(back.options).toEqual(opts);
    expect(createElements(back.elements)).toEqual(createElements(inputs));
    expect(exported(back.elements, back.options).whelan.name).toBe(doc.whelan.name);
  });

  it("defaults missing options and modifiers it can't use", () => {
    const r = parseDocument('{"version": 2, "elements": [{"type": "bead", "modifier": "raised"}]}');
    expect(r.options).toEqual(DEFAULT_NAMING_OPTIONS);
    expect(r.elements).toEqual([{ type: "bead", mod: "" }]);
    const astragal = parseDocument('{"version": 2, "elements": [{"type": "astragal"}]}');
    expect(astragal.elements).toEqual([{ type: "astragal", mod: "", fi: true }]);
    const partial = parseDocument(
      '{"version": 2, "elements": [], "whelan": {"options": {"edge": true}}}',
    );
    expect(partial.options).toEqual({ ...DEFAULT_NAMING_OPTIONS, edge: true });
    expect(parseDocument('{"version": 2, "elements": [], "whelan": 1}').options).toEqual(
      DEFAULT_NAMING_OPTIONS,
    );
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
    expect(() =>
      parseDocument(
        '{"version": 2, "elements": [], "whelan": {"options": {"connectives": "some"}}}',
      ),
    ).toThrow(/"connectives"/);
    expect(() => parseDocument('{"elements": [{"type": "quirk", "width": "x"}]}')).toThrow(
      /"width"/,
    );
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
    expect(r.fromVersion).toBe(1);
    expect(r.elements).toEqual([
      { type: "quirk", mod: "", h: 0.125, w: 0.0625, step: 0 },
      { type: "ovolo", mod: "", w: 0.375, h: 0.375, step: -0.0625 },
      { type: "fillet", mod: "", w: 0.125, step: -0.125 },
    ]);
  });
});

describe("importErrorMessage", () => {
  it("gives a document error's message and rethrows anything else", () => {
    expect(importErrorMessage(new DocumentError("Bad."))).toBe("Bad.");
    expect(() => importErrorMessage(new TypeError("bug"))).toThrow(/bug/);
  });
});
