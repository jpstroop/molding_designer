import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { CUT_SPOT_SECTION } from "../../../src/ui/about/aboutSection";
import { sectionId } from "../../../src/ui/about/aboutSection";

describe("CUT_SPOT_SECTION", () => {
  it("explains wood with no thickness as a wall, and a groove with no width as a groove", () => {
    expect(CUT_SPOT_SECTION).toEqual({ wood: "wall", groove: "groove" });
  });
});

describe("sectionId", () => {
  it("prefixes each section so its id stays apart from the rest of the page", () => {
    expect(sectionId("twoQuirks")).toBe("about-twoQuirks");
    expect(sectionId("intro")).toBe("about-intro");
  });
});
