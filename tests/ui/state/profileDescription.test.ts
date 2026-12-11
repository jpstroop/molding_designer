import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createElements } from "../../../src/core/element";
import { DocumentError } from "../../../src/core/document/documentError";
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
