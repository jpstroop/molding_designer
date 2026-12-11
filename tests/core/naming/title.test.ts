import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { analyze } from "../../../src/core/analysis";
import type { ProfileElement } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import { buildBoard } from "../../../src/core/geometry/board";
import type { ProfileTitle } from "../../../src/core/naming/title";
import { profileTitle } from "../../../src/core/naming/title";
import { DEFAULT_NAMING_OPTIONS } from "../../../src/core/naming/whelan";
import type { RightSide } from "../../../src/core/sides";
import { NO_CENTER } from "../../../src/core/sides";
import { ONE_SIDED } from "../../../src/core/sides";
import { builtRight } from "../../../src/core/sides";
import { patchCenter } from "../../../src/core/sides";

const LEFT: ReadonlyArray<ProfileElement> = createElements([
  { type: "fillet", w: 0.1875, step: -0.0625 },
  { type: "reverseOgee", w: 0.75, h: 0.5, step: -0.0625 },
  { type: "fillet", w: 0.1875, step: -0.0625 },
]);

function title(right: RightSide): ProfileTitle {
  const a = analyze(LEFT, DEFAULT_NAMING_OPTIONS);
  return profileTitle(LEFT, right, a, buildBoard(LEFT, builtRight(LEFT, right), right.center));
}

describe("profileTitle", () => {
  it("is the profile's own name and codes when it is one-sided", () => {
    expect(title(ONE_SIDED)).toEqual({
      name: "FILLET and REVERSE OGEE with FILLET",
      codes: { withSteps: "FRF", withoutSteps: "FRF" },
    });
  });

  it("names a two-sided profile as a whole", () => {
    const bead = patchCenter(NO_CENTER, { type: "bead" });
    expect(title({ ...ONE_SIDED, mirror: true, center: bead })).toEqual({
      name: "SYMMETRICAL OVOLO and FILLET and REVERSE OGEE with FILLET",
      codes: { withSteps: "DVFRF", withoutSteps: "DVFRF" },
    });
  });
});
