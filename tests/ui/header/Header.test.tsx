import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { analyze } from "../../../src/core/analysis";
import { DEFAULT_KIT } from "../../../src/core/cutcheck/kit";
import { DEFAULT_NAMING_OPTIONS } from "../../../src/core/naming/whelan";
import { Header } from "../../../src/ui/header/Header";
import { START } from "../../../src/ui/state/designer";

describe("Header", () => {
  it("shows the name, code and measures", () => {
    render(<Header analysis={analyze(START, DEFAULT_NAMING_OPTIONS, DEFAULT_KIT)} count={3} />);
    expect(screen.getByText("FILLET, REVERSE OGEE with FILLET")).toBeTruthy();
    expect(screen.getByText("(FRF)")).toBeTruthy();
    expect(screen.getByText(/^Cuts .* · 3 elements$/)).toBeTruthy();
  });

  it("shows the profile-wide naming notes", () => {
    const opts = { ...DEFAULT_NAMING_OPTIONS, edge: true };
    const { container } = render(<Header analysis={analyze(START, opts, DEFAULT_KIT)} count={3} />);
    expect(container.querySelectorAll(".global")).toHaveLength(1);
  });
});
