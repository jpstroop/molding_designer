import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { analyze } from "../../../src/core/analysis";
import { DEFAULT_KIT } from "../../../src/core/cutcheck/kit";
import { createElements } from "../../../src/core/element";
import { CodeError } from "../../../src/core/naming/fromCode";
import { codeErrorMessage } from "../../../src/core/naming/fromCode";
import { profileFromCode } from "../../../src/core/naming/fromCode";
import { DEFAULT_NAMING_OPTIONS } from "../../../src/core/naming/whelan";
import { NAMING_CASES } from "../fixtures";

function codeOf(code: string): string {
  const seed = profileFromCode(code);
  const opts = { ...DEFAULT_NAMING_OPTIONS, left: seed.left, edge: seed.edge };
  return analyze(createElements(seed.elements), opts, DEFAULT_KIT).naming.code;
}

describe("profileFromCode", () => {
  it("reads elements innermost first at their default sizes", () => {
    expect(profileFromCode("QOB")).toEqual({
      elements: [
        { type: "quirk", mod: "", step: 0 },
        { type: "ogee", mod: "", step: 0 },
        { type: "bead", mod: "", step: 0 },
      ],
      left: false,
      edge: false,
    });
  });

  it("reads modifiers, raised and dropped steps, left, edge and spaces", () => {
    const seed = profileFromCode("  left e F rbV dlO sA ");
    expect(seed.left).toBe(true);
    expect(seed.edge).toBe(true);
    expect(seed.elements).toEqual([
      { type: "fillet", mod: "", step: 0 },
      { type: "ovolo", mod: "back", step: 0.0625 },
      { type: "ogee", mod: "lying", step: -0.0625 },
      { type: "astragal", mod: "soft", step: 0 },
    ]);
  });

  it("names every fixture's code back to itself", () => {
    for (const c of NAMING_CASES) expect(codeOf(c.expectedCode)).toBe(c.expectedCode);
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

describe("codeErrorMessage", () => {
  it("gives a code error's message and rethrows anything else", () => {
    expect(codeErrorMessage(new CodeError("Bad."))).toBe("Bad.");
    expect(() => codeErrorMessage(new TypeError("bug"))).toThrow(/bug/);
  });
});
