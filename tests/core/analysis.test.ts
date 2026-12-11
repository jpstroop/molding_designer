import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { analyze } from "../../src/core/analysis";
import { createElements } from "../../src/core/element";
import { buildProfile } from "../../src/core/geometry/build";
import { nameProfile } from "../../src/core/naming/whelan";
import { NAMING_CASES } from "../support/namingFixtures";

describe("analyze", () => {
  it("builds and names every fixture as the geometry and naming do on their own", () => {
    for (const c of NAMING_CASES) {
      const elements = createElements(c.elements);
      const a = analyze(elements);
      expect(a.profile).toEqual(buildProfile(elements));
      expect(a.naming).toEqual(nameProfile(elements, a.profile));
      expect(a.naming.code.replaceAll("-", "")).toBe(c.expectedCode);
    }
  });

  it("builds one side of a two-sided board open, with no wall up to the face", () => {
    const elements = createElements([{ type: "fillet" }, { type: "bead", step: 0.25 }]);
    expect(analyze(elements, { open: true }).profile).toEqual(
      buildProfile(elements, { open: true }),
    );
    expect(analyze(elements).profile.faceGap).toBeGreaterThan(0);
    expect(analyze(elements, { open: true }).profile.faceGap).toBe(0);
  });
});
