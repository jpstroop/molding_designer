import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ProfileSummary } from "../../../src/ui/summary/ProfileSummary";

describe("ProfileSummary", () => {
  it("shows the name, code and measures, marked for the footnote", () => {
    render(
      <ProfileSummary
        title={{
          name: "FILLET and REVERSE OGEE with FILLET",
          codes: { withSteps: "FRF", withoutSteps: "FRF" },
        }}
        measures="Cuts 1 1⁄8″ on × 11⁄16″ down · chord ≈1 5⁄16″ at 31° · 3 elements"
      />,
    );
    expect(screen.getByText("FILLET and REVERSE OGEE with FILLET")).toBeTruthy();
    expect(screen.getByText("(FRF)")).toBeTruthy();
    expect(screen.getByText(/^Cuts .* · 3 elements$/)).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "About the names and codes" }).getAttribute("href"),
    ).toBe("#naming-note");
  });
});
