import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { analyze } from "../../../src/core/analysis";
import { createElements } from "../../../src/core/element";
import { codeVariants } from "../../../src/core/naming/codes";

const STEPPED = createElements([
  { type: "fillet", w: 0.1875, step: -0.0625 },
  { type: "reverseOgee", w: 0.75, h: 0.5, step: -0.0625 },
  { type: "fillet", w: 0.1875, step: 0.125 },
]);

describe("codeVariants", () => {
  it("gives the code with and without step letters", () => {
    expect(codeVariants(STEPPED, analyze(STEPPED))).toEqual({
      withSteps: "FRrF",
      withoutSteps: "FRF",
    });
  });
});
