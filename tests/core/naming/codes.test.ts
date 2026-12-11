import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { analyze } from "../../../src/core/analysis";
import { createElements } from "../../../src/core/element";
import { bothCodes } from "../../../src/core/naming/codes";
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
    expect(codeVariants(STEPPED, on, analyze(STEPPED, on))).toEqual(both);
    expect(codeVariants(STEPPED, off, analyze(STEPPED, off))).toEqual(both);
  });
});

describe("bothCodes", () => {
  it("codes again under the other choice of step letters, and files each code by its choice", () => {
    const on = DEFAULT_NAMING_OPTIONS;
    const off = { ...on, stepMods: false };
    const recode = (o: typeof on): string => (o.stepMods ? "with" : "without");
    expect(bothCodes("with", on, recode)).toEqual({ withSteps: "with", withoutSteps: "without" });
    expect(bothCodes("without", off, recode)).toEqual({
      withSteps: "with",
      withoutSteps: "without",
    });
  });
});
