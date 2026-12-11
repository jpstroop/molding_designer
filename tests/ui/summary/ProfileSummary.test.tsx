import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { analyze } from "../../../src/core/analysis";
import { createElements } from "../../../src/core/element";
import { buildBoard } from "../../../src/core/geometry/board";
import { codeVariants } from "../../../src/core/naming/codes";
import { DEFAULT_NAMING_OPTIONS } from "../../../src/core/naming/whelan";
import type { RightSide } from "../../../src/core/sides";
import { NO_CENTER } from "../../../src/core/sides";
import { ONE_SIDED } from "../../../src/core/sides";
import { builtRight } from "../../../src/core/sides";
import { patchCenter } from "../../../src/core/sides";
import type { ProfileTitle } from "../../../src/ui/summary/ProfileSummary";
import { ProfileSummary } from "../../../src/ui/summary/ProfileSummary";
import { profileTitle } from "../../../src/ui/summary/ProfileSummary";
import { START } from "../../../src/ui/state/designer";

function title(right: RightSide): ProfileTitle {
  const a = analyze(START, DEFAULT_NAMING_OPTIONS);
  const codes = codeVariants(START, DEFAULT_NAMING_OPTIONS, a);
  return profileTitle(
    START,
    right,
    a,
    codes,
    buildBoard(START, builtRight(START, right), right.center),
  );
}

describe("profileTitle", () => {
  it("is the profile's own name, codes and measures when it is one-sided", () => {
    expect(title(ONE_SIDED)).toEqual({
      name: "FILLET and REVERSE OGEE with FILLET",
      codes: { withSteps: "FRF", withoutSteps: "FRF" },
      measures: "Cuts 1 1⁄8″ on × 11⁄16″ down · chord ≈1 5⁄16″ at 31° · 3 elements",
    });
  });

  it("names a two-sided profile as a whole, with the board's measures", () => {
    const bead = patchCenter(NO_CENTER, { type: "bead" });
    const t = title({ ...ONE_SIDED, mirror: true, center: bead });
    expect(t.name).toBe("SYMMETRICAL OVOLO and FILLET and REVERSE OGEE with FILLET");
    expect(t.codes.withSteps).toBe("DVFRF");
    expect(t.measures).toBe("2 1⁄2″ wide × 13⁄16″ deep · 7 elements");
    const rightElements = createElements([{ type: "cove" }], 4);
    expect(title({ ...ONE_SIDED, elements: rightElements }).measures).toMatch(/· 4 elements$/);
  });
});

describe("ProfileSummary", () => {
  it("shows the name, code and measures, marked for the footnote", () => {
    render(<ProfileSummary title={title(ONE_SIDED)} />);
    expect(screen.getByText("FILLET and REVERSE OGEE with FILLET")).toBeTruthy();
    expect(screen.getByText("(FRF)")).toBeTruthy();
    expect(screen.getByText(/^Cuts .* · 3 elements$/)).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "About the names and codes" }).getAttribute("href"),
    ).toBe("#naming-note");
  });
});
