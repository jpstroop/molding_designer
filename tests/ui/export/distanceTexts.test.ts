import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { distanceTexts } from "../../../src/ui/export/distanceTexts";

describe("distanceTexts", () => {
  it("gives both ends in order", () => {
    expect(
      distanceTexts([
        { across: 1.125, down: 0.125 },
        { across: 0.9375, down: 0.625 },
      ]),
    ).toEqual({ across: "1 1⁄8″ to 15⁄16″", down: "1⁄8″ to 5⁄8″" });
  });

  it("gives a distance once where both ends read the same", () => {
    expect(
      distanceTexts([
        { across: 0.1875, down: 0.6875 },
        { across: 0, down: 0.6875 + 1e-9 },
      ]),
    ).toEqual({ across: "3⁄16″ to 0″", down: "11⁄16″" });
  });

  it("marks distances that aren't exact sixteenths", () => {
    expect(
      distanceTexts([
        { across: 0.52, down: 0.3 },
        { across: 0.25, down: 0.25 },
      ]),
    ).toEqual({ across: "≈1⁄2″ to 1⁄4″", down: "≈5⁄16″ to 1⁄4″" });
  });

  it("says which ends are above the face, and never that the face itself is", () => {
    const downs = (...values: ReadonlyArray<number>): string =>
      distanceTexts(values.map((down) => ({ across: 0, down }))).down;
    expect(downs(-0.125, -0.125)).toBe("1⁄8″ above");
    expect(downs(-0.125, 0.125)).toBe("1⁄8″ above to 1⁄8″");
    expect(downs(-0.25, -0.3)).toBe("1⁄4″ above to ≈5⁄16″ above");
    expect(downs(-1e-12, 0)).toBe("0″");
  });
});
