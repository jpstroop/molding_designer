import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { analyze } from "../../../src/core/analysis";
import { DEFAULT_NAMING_OPTIONS } from "../../../src/core/naming/whelan";
import { ProfileSummary } from "../../../src/ui/summary/ProfileSummary";
import { START } from "../../../src/ui/state/designer";

describe("ProfileSummary", () => {
  it("shows the name, code and measures", () => {
    render(
      <ProfileSummary
        analysis={analyze(START, DEFAULT_NAMING_OPTIONS)}
        count={3}
        twoSided={false}
      />,
    );
    expect(screen.getByText("FILLET and REVERSE OGEE with FILLET")).toBeTruthy();
    expect(screen.getByText("(FRF)")).toBeTruthy();
    expect(screen.getByText(/^Cuts .* · 3 elements$/)).toBeTruthy();
    expect(screen.getByText(/^Name and code after John Whelan’s systematic naming/)).toBeTruthy();
    expect(screen.queryByText(/^Two-sided/)).toBeNull();
  });

  it("says the name describes the left side of a two-sided profile", () => {
    render(<ProfileSummary analysis={analyze(START, DEFAULT_NAMING_OPTIONS)} count={3} twoSided />);
    expect(
      screen.getByText(/^Two-sided: the name, code and measures describe the left side/),
    ).toBeTruthy();
  });
});
