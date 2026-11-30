import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { analyze } from "../../../src/core/analysis";
import { CATALOGUE } from "../../../src/core/cutcheck/kit";
import { DEFAULT_NAMING_OPTIONS } from "../../../src/core/naming/whelan";
import { ProfileSummary } from "../../../src/ui/summary/ProfileSummary";
import { START } from "../../../src/ui/state/designer";

describe("ProfileSummary", () => {
  it("shows the name, code and measures", () => {
    render(
      <ProfileSummary analysis={analyze(START, DEFAULT_NAMING_OPTIONS, CATALOGUE)} count={3} />,
    );
    expect(screen.getByText("FILLET, REVERSE OGEE with FILLET")).toBeTruthy();
    expect(screen.getByText("(FRF)")).toBeTruthy();
    expect(screen.getByText(/^Cuts .* · 3 elements$/)).toBeTruthy();
    expect(screen.getByText(/^Name and code after John Whelan’s systematic naming/)).toBeTruthy();
  });

  it("shows the profile-wide naming notes", () => {
    const opts = { ...DEFAULT_NAMING_OPTIONS, edge: true };
    const { container } = render(
      <ProfileSummary analysis={analyze(START, opts, CATALOGUE)} count={3} />,
    );
    expect(container.querySelectorAll(".global")).toHaveLength(1);
  });
});
