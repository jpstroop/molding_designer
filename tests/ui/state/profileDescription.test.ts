import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { analyze } from "../../../src/core/analysis";
import type { ProfileElement } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import { serializeDocument } from "../../../src/core/document/document";
import { profileFromCode } from "../../../src/core/naming/fromCode";
import type { NamingNote } from "../../../src/core/naming/notes";
import { DocumentError } from "dtaw-common/core";
import { parseDocument } from "../../../src/core/document/document";
import { NO_CENTER } from "../../../src/core/sides";
import { ONE_SIDED } from "../../../src/core/sides";
import { patchCenter } from "../../../src/core/sides";
import { SAMPLE } from "../../../src/ui/state/sample";
import { UNCODED_NAME } from "../../../src/ui/state/profileDescription";
import { describeProfile } from "../../../src/ui/state/profileDescription";
import { profileSides } from "../../../src/ui/state/profileDescription";
import { readProfile } from "../../../src/ui/state/profileDescription";
import { COVE } from "../../support/profiles";

describe("describeProfile", () => {
  it("names, codes and writes a profile, defaulting its name to its code", () => {
    const sample = describeProfile(SAMPLE);
    expect(sample.title.name).toBe("FILLET and REVERSE OGEE with FILLET");
    expect(sample.title.codes.withSteps).toBe("FRF");
    expect(sample.measures).toMatch(/^Cuts .* · 3 elements$/);
    expect(sample.defaultName).toBe("FRF");
    expect(sample.analysis.naming.code).toBe("FRF");
    expect(sample.rightAnalysis.profile).toBeDefined();
    expect(sample.board).toBeDefined();
    expect(sample.document.whelan.codes.withSteps).toBe("FRF");
    expect(sample.json).toContain('"withSteps": "FRF"');
  });

  it("keeps the measures shown with the drawing to the nearest sixteenth", () => {
    const left = createElements([{ type: "fillet", w: 3.15625, step: -0.28125 }]);
    const { measures } = describeProfile({ left, right: ONE_SIDED });
    expect(measures).toMatch(/^Cuts ≈3 3⁄16″ on × ≈5⁄16″ down · /);
  });

  it("counts a curve's bulge past the board edge in the width shown with the drawing", () => {
    const left = createElements([
      { type: "bevel", w: 0.6875, h: 0.0625, step: 0 },
      { type: "flute", w: 0.25, h: 0.3125, step: 0 },
    ]);
    expect(describeProfile({ left, right: ONE_SIDED }).measures).toMatch(/^Cuts ≈1″ on × /);
  });

  it("describes each profile object once", () => {
    const sample = describeProfile(SAMPLE);
    expect(describeProfile(SAMPLE)).toBe(sample);
    expect(describeProfile({ ...SAMPLE })).not.toBe(sample);
    expect(describeProfile({ ...SAMPLE })).toEqual(sample);
  });

  it("names a profile with nothing to code New profile", () => {
    expect(UNCODED_NAME).toBe("New profile");
    expect(describeProfile({ left: [], right: ONE_SIDED }).defaultName).toBe(UNCODED_NAME);
  });

  it("names a two-sided profile as a whole", () => {
    const mirrored = describeProfile({ left: COVE.left, right: { ...ONE_SIDED, mirror: true } });
    expect(mirrored.document.right?.mirror).toBe(true);
    expect(mirrored.defaultName).toBe(mirrored.title.codes.withSteps);
  });

  it("names the center element of a two-sided profile on its own", () => {
    const bead = patchCenter(NO_CENTER, { type: "bead" });
    const two = describeProfile({
      left: COVE.left,
      right: { ...ONE_SIDED, mirror: true, center: bead },
    });
    expect(two.centerNaming?.code).toBe("B");
    expect(two.centerNaming?.labels).toEqual(["BEAD"]);
  });

  it("has no center naming without a center element or a second side", () => {
    const back = describeProfile({ left: COVE.left, right: { ...ONE_SIDED, mirror: true } });
    expect(back.centerNaming).toBeUndefined();
    const bead = patchCenter(NO_CENTER, { type: "bead" });
    expect(
      describeProfile({ left: COVE.left, right: { ...ONE_SIDED, center: bead } }).centerNaming,
    ).toBeUndefined();
  });
});

describe("describeProfile's spots that can't be cut", () => {
  const WOOD = "Can’t be cut: the wood between these two walls has no thickness.";

  function seeded(code: string, from = 1): ReadonlyArray<ProfileElement> {
    return createElements(profileFromCode(code), from);
  }

  function noted(notes: ReadonlyArray<ReadonlyArray<NamingNote>>): ReadonlyArray<number> {
    return notes.flatMap((own, k) => (own.some((n) => n.text === WOOD) ? [k] : []));
  }

  it("finds the spots on the board and notes them on their elements' cards", () => {
    const d = describeProfile({ left: seeded("FQQF"), right: ONE_SIDED });
    expect(d.cutSpots.map((s) => s.level)).toEqual(["cannotCut"]);
    expect(noted(d.analysis.naming.notes)).toEqual([1]);
  });

  it("leaves a profile with nothing that can't be cut as the analysis names it", () => {
    const left = seeded("BB");
    const d = describeProfile({ left, right: ONE_SIDED });
    expect(d.cutSpots).not.toHaveLength(0);
    expect(d.analysis).toEqual(analyze(left));
  });

  it("notes a right side of its own, and both innermost elements across the center line", () => {
    const left = seeded("QV");
    const right = { ...ONE_SIDED, elements: seeded("QFQQF", left.length + 1) };
    const d = describeProfile({ left, right });
    expect(noted(d.analysis.naming.notes)).toEqual([0]);
    expect(noted(d.rightAnalysis.naming.notes)).toEqual([0, 2]);
  });

  it("notes a mirrored right side's spots on the left side alone", () => {
    const left = seeded("FQQF");
    const kept = seeded("FQQF", left.length + 1);
    const d = describeProfile({ left, right: { ...ONE_SIDED, mirror: true, elements: kept } });
    expect(d.cutSpots).toHaveLength(2);
    expect(noted(d.analysis.naming.notes)).toEqual([1]);
    expect(noted(d.rightAnalysis.naming.notes)).toEqual([]);
  });

  it("writes the same document whether or not a spot is noted", () => {
    const left = seeded("FQQF");
    const d = describeProfile({ left, right: ONE_SIDED });
    expect(d.json).toBe(serializeDocument(d.document));
    expect(readProfile(d.json).left).toEqual(left);
  });
});

describe("readProfile", () => {
  it("reads a profile's text back into its sides", () => {
    expect(readProfile(describeProfile(COVE).json)).toEqual(COVE);
  });

  it("numbers the right side's elements after the left side's", () => {
    const text = JSON.stringify({
      format: "molding-profile",
      version: 3,
      elements: [{ type: "fillet" }],
      right: { mirror: false, elements: [{ type: "bead" }] },
    });
    const sides = profileSides(parseDocument(text));
    expect(sides.left).toEqual(createElements([{ type: "fillet" }]));
    expect(sides.right.elements.map((e) => e.id)).toEqual([2]);
  });

  it("rejects a document it can't read", () => {
    expect(() => readProfile("{")).toThrow(DocumentError);
  });
});
