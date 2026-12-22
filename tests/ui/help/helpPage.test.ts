import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { cutSpotHelp } from "../../../src/ui/help/helpPage";

describe("cutSpotHelp", () => {
  it("points each kind of spot that can't be cut at its section of the Help and About page", () => {
    expect(cutSpotHelp("wood")).toBe("https://jopast.io/dtaw/moldings/about/#wall");
    expect(cutSpotHelp("groove")).toBe("https://jopast.io/dtaw/moldings/about/#groove");
  });
});
