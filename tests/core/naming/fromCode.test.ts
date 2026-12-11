import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { analyze } from "../../../src/core/analysis";
import { createElements } from "../../../src/core/element";
import { CodeError } from "../../../src/core/naming/fromCode";
import { profileFromCode } from "../../../src/core/naming/fromCode";
import { DEFAULT_NAMING_OPTIONS } from "../../../src/core/naming/whelan";
import { NAMING_CASES } from "../fixtures";

function codeOf(code: string): string {
  return analyze(createElements(profileFromCode(code)), DEFAULT_NAMING_OPTIONS).naming.code;
}

describe("profileFromCode", () => {
  it("reads elements innermost first at their default sizes", () => {
    expect(profileFromCode("QOB")).toEqual([
      { type: "quirk", mod: "", step: 0 },
      { type: "ogee", mod: "", step: 0 },
      { type: "bead", mod: "", step: 0 },
    ]);
  });

  it("reads modifiers, raised and dropped steps and spaces, skipping the plane's left and e", () => {
    expect(profileFromCode("  left e F rbV dlO sA ")).toEqual([
      { type: "fillet", mod: "", step: 0 },
      { type: "ovolo", mod: "back", step: 0.0625 },
      { type: "ogee", mod: "lying", step: -0.0625 },
      { type: "astragal", mod: "soft", step: 0 },
    ]);
  });

  it("names every fixture's code back to its letters, at default sizes", () => {
    for (const c of NAMING_CASES) {
      expect(codeOf(c.expectedCode).replaceAll("-", "")).toBe(c.expectedCode);
    }
  });

  it("keeps an ovolo and cove written side by side from joining smoothly", () => {
    expect(profileFromCode("VC").map((e) => e.type)).toEqual(["ovolo", "fillet", "cove"]);
    expect(profileFromCode("CV")[1]?.step).toBe(0.0625);
    expect(profileFromCode("CdV")[1]?.step).toBe(-0.0625);
    expect(profileFromCode("V-C").map((e) => e.type)).toEqual(["ovolo", "cove"]);
    expect(codeOf("V-C")).toBe("O");
    expect(profileFromCode("C-V")[1]?.step).toBe(0);
  });

  it("adds the understood fillet or step only where an ovolo and cove would join smoothly", () => {
    for (const code of ["VrC", "bVC", "VbC", "bVrC", "bVbC", "CbV", "bCV", "bCbV", "VCV", "CVC"]) {
      expect(codeOf(code)).toBe(code);
    }
    expect(profileFromCode("VrC").map((e) => e.type)).toEqual(["ovolo", "cove"]);
    expect(profileFromCode("bVC").map((e) => e.type)).toEqual(["ovolo", "cove"]);
    expect(profileFromCode("bVbC")[1]?.step).toBe(0.0625);
    expect(profileFromCode("CbV")[1]?.step).toBe(0);
  });

  it("seeds VdC with no fillet, its drop understood where it runs on from the vertical ends", () => {
    expect(profileFromCode("VdC").map((e) => e.type)).toEqual(["ovolo", "cove"]);
    expect(codeOf("VdC")).toBe("VC");
  });

  it("seeds a dropped bead low enough to stay a dropped bead (Whelan's CdB, p. 231)", () => {
    for (const code of ["CdB", "FdB", "LdB", "AdB", "HdB"]) expect(codeOf(code)).toBe(code);
    expect(profileFromCode("CdB")[1]).toEqual({
      type: "bead",
      mod: "",
      step: -0.0625,
      w: 0.3125,
      h: 0.0625,
    });
    expect(profileFromCode("QB")[1]).toEqual({ type: "bead", mod: "", step: 0 });
  });

  it("seeds a bead, flute or lying ogee low where its half circle would hide a step", () => {
    const codes = ["CrB", "BdB", "FrB", "HrB", "FdH", "HrF", "FrlO", "FdlR", "lOrV", "lRdV"];
    for (const code of codes) expect(codeOf(code)).toBe(code);
    const low = { w: 0.3125, h: 0.0625 };
    expect(profileFromCode("CrB")[1]).toEqual({ type: "bead", mod: "", step: 0.0625, ...low });
    expect(profileFromCode("BdB")[0]).toEqual({ type: "bead", mod: "", step: 0, ...low });
    expect(profileFromCode("BrB")[0]).toEqual({ type: "bead", mod: "", step: 0 });
  });

  it("leaves the half circle where something else at the step runs on from it too", () => {
    expect(profileFromCode("QrB")[1]).toEqual({ type: "bead", mod: "", step: 0.0625 });
    expect(codeOf("QrB")).toBe("QB");
  });

  it("reads a hyphenated code (Whelan's LO-B, p. 228)", () => {
    expect(profileFromCode("LO-B").map((e) => e.type)).toEqual(["bevel", "ogee", "bead"]);
  });

  it("rejects what it can't read, saying where", () => {
    const cases: ReadonlyArray<readonly [string, RegExp]> = [
      ["QxB", /^Position 2: "x" isn't an element letter or a modifier\.$/],
      ["FbrV", /^Position 3: "r" is out of order/],
      ["FbbV", /^Position 3: "b" is out of order/],
      ["rF", /^Position 1: the innermost element can't be raised or dropped/],
      ["FbF", /^Position 2: a FILLET can't be back \("b"\)\.$/],
      ["Fb", /^Position 2: modifiers need an element letter after them\.$/],
      ["", /^The code has no element letters\.$/],
      ["left ", /^The code has no element letters\.$/],
      ["eeF", /^Position 2: "e" isn't an element letter/],
    ];
    for (const [code, message] of cases) {
      expect(() => profileFromCode(code)).toThrow(CodeError);
      expect(() => profileFromCode(code)).toThrow(message);
    }
  });
});
