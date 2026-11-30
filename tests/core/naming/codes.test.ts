import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { analyze } from "../../../src/core/analysis";
import { DEFAULT_KIT } from "../../../src/core/cutcheck/kit";
import { createElements } from "../../../src/core/element";
import { codeVariants } from "../../../src/core/naming/codes";
import { DEFAULT_NAMING_OPTIONS } from "../../../src/core/naming/whelan";

const STEPPED = createElements([
  { type: "fillet", w: 0.1875, step: -0.0625 },
  { type: "reverseOgee", w: 0.75, h: 0.5, step: -0.0625 },
  { type: "fillet", w: 0.1875, step: 0.125 },
]);

describe("codeVariants", () => {
  it("gives the code with and without step letters, whichever option is on", () => {
    const both = { withSteps: "FRrF", withoutSteps: "FRF" };
    const on = DEFAULT_NAMING_OPTIONS;
    const off = { ...on, stepMods: false };
    expect(codeVariants(STEPPED, on, analyze(STEPPED, on, DEFAULT_KIT))).toEqual(both);
    expect(codeVariants(STEPPED, off, analyze(STEPPED, off, DEFAULT_KIT))).toEqual(both);
  });
});
