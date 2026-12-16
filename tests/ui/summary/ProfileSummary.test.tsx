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
    const name = screen.getByText("FILLET and REVERSE OGEE with FILLET");
    const code = screen.getByText("(FRF)");
    expect(name.className).toBe("title-name");
    expect(name.parentElement?.textContent).toBe("FILLET and REVERSE OGEE with FILLET (FRF)");
    expect(code.parentElement).toBe(name.parentElement);
    expect(screen.getByText(/^Cuts .* · 3 elements$/)).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "About the names and codes" }).getAttribute("href"),
    ).toBe("#naming-note");
  });
});
