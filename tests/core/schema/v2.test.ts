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
import { exportDocument } from "../../../src/core/schema/v2";
import { parseDocument } from "../../../src/core/schema/v2";
import { serializeDocument } from "../../../src/core/schema/v2";
import { GOLDENS } from "../fixtures";
import { NAMING_CASES } from "../fixtures";
import { NAMING_OPTIONS } from "../fixtures";

/**
 * Overall measures where the port knowingly differs from the prototype, with the reason. Every
 * entry is explained.
 */
const KNOWN_MEASURE_DIFFERENCES: Readonly<Record<string, string>> = {
  QV:
    "The quirk carries on the ovolo's ellipse instead of its osculating circle: " +
    "width on 1.1563 against the prototype's 1.1994.",
};

describe("differential: the port reproduces the prototype's exports", () => {
  for (const c of NAMING_CASES) {
    const golden = GOLDENS.cases.find((g) => g.expectedCode === c.expectedCode);
    it(c.expectedCode, () => {
      expect(golden).toBeDefined();
      const ref = golden?.doc;
      const els = createElements(c.elements);
      const doc = exportDocument(
        els,
        NAMING_OPTIONS,
        DEFAULT_KIT,
        analyze(els, NAMING_OPTIONS, DEFAULT_KIT),
      );
      expect(doc.name).toBe(ref?.name);
      expect(doc.code).toBe(ref?.code);
      expect(doc.listedUnder).toBe(ref?.listedUnder);
      expect(doc.elements.map((e) => e["code"])).toEqual(ref?.elements.map((e) => e["code"]));
      expect(doc.elements.map((e) => e["cited"])).toEqual(ref?.elements.map((e) => e["cited"]));
      expect(doc.namingNotes.map((n) => [n.index, n.notes.map((x) => x.level)])).toEqual(
        ref?.namingNotes.map((n) => [n.index, n.notes.map((x) => x.level)]),
      );
      expect(doc.cutCheck.elements.map((e) => [e.level, e.notes.map((x) => x.level)])).toEqual(
        ref?.cutCheck.elements.map((e) => [e.level, e.notes.map((x) => x.level)]),
      );
      expect(doc.cutCheck.problems.map((p) => p.level)).toEqual(
        ref?.cutCheck.problems.map((p) => p.level),
      );
      expect(doc.cutCheck.toolsNeeded).toEqual(ref?.cutCheck.toolsNeeded);
      if (KNOWN_MEASURE_DIFFERENCES[c.expectedCode] === undefined) {
        const o = doc.overall;
        const r = ref?.overall;
        expect(Math.abs(o.widthOn - (r?.widthOn ?? NaN))).toBeLessThan(0.005);
        expect(Math.abs(o.depthDown - (r?.depthDown ?? NaN))).toBeLessThan(0.005);
        expect(Math.abs(o.faceLevel - (r?.faceLevel ?? NaN))).toBeLessThan(0.005);
        expect(Math.abs(o.chord - (r?.chord ?? NaN))).toBeLessThan(0.005);
      }
    });
  }
});

function exported(
  inputs: ReadonlyArray<ElementInput>,
  opts: NamingOptions = DEFAULT_NAMING_OPTIONS,
): ProfileDocument {
  const els = createElements(inputs);
  return exportDocument(els, opts, DEFAULT_KIT, analyze(els, opts, DEFAULT_KIT));
}

describe("exportDocument", () => {
  it("writes every parameter under its JSON key, plus astragal and cite flags", () => {
    const doc = exported([
      { type: "astragal", fi: false },
      { type: "fillet", cite: false },
      { type: "quirk" },
    ]);
    expect(doc.elements[0]).toEqual({
      type: "astragal",
      name: "ASTRAGAL",
      code: "A",
      modifier: "",
      cited: true,
      diameter: 0.25,
      filletWidth: 0.0625,
      step: 0,
      innerFillet: false,
    });
    expect(doc.elements[1]?.["cite"]).toBe(false);
    expect(doc.elements[1]?.["cited"]).toBe(false);
    expect(doc.elements[2]?.["bottomWidth"]).toBe(0.03125);
  });

  it("writes the kit sorted and the geometry as points and an SVG path", () => {
    const els = createElements([{ type: "fillet", w: 0.25 }]);
    const kit = { ...DEFAULT_KIT, hr: [4, 2], beads: [0.25, 0.125] };
    const doc = exportDocument(
      els,
      DEFAULT_NAMING_OPTIONS,
      kit,
      analyze(els, DEFAULT_NAMING_OPTIONS, kit),
    );
    expect(doc.toolKit.hollowsAndRounds).toEqual([
      { number: 2, radius: 0.125 },
      { number: 4, radius: 0.25 },
    ]);
    expect(doc.toolKit.beadingPlanes).toEqual([0.125, 0.25]);
    expect(doc.geometry.points).toEqual([
      [0, 0],
      [0.25, 0],
    ]);
    expect(doc.geometry.svgPathInches).toBe("M0 0 L0.25 0");
    expect(serializeDocument(doc)).toContain('\n  "format": "molding-profile"');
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
    expect(exported(back.elements, back.options).name).toBe(doc.name);
  });

  it("defaults missing options and modifiers it can't use", () => {
    const r = parseDocument('{"version": 2, "elements": [{"type": "bead", "modifier": "raised"}]}');
    expect(r.options).toEqual(DEFAULT_NAMING_OPTIONS);
    expect(r.elements).toEqual([{ type: "bead", mod: "" }]);
    const astragal = parseDocument('{"version": 2, "elements": [{"type": "astragal"}]}');
    expect(astragal.elements).toEqual([{ type: "astragal", mod: "", fi: true }]);
    const partial = parseDocument(
      '{"version": 2, "elements": [], "naming": {"options": {"edge": true}}}',
    );
    expect(partial.options).toEqual({ ...DEFAULT_NAMING_OPTIONS, edge: true });
    expect(parseDocument('{"version": 2, "elements": [], "naming": 1}').options).toEqual(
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
        '{"version": 2, "elements": [], "naming": {"options": {"connectives": "some"}}}',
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
