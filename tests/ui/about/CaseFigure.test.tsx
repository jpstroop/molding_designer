import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { profileFromCode } from "../../../src/core/naming/fromCode";
import { ABOUT_FIGURE } from "../../../src/ui/about/CaseFigure";
import { CaseFigure } from "../../../src/ui/about/CaseFigure";

describe("CaseFigure", () => {
  it("draws the profile with a ring on each spot that can't be cut, captioned with its code", () => {
    const { container } = render(<CaseFigure figure={profileFromCode("FQQF")} note={undefined} />);
    const svg = screen.getByRole("img", { name: "Drawing of FQQF" });
    expect(svg.querySelectorAll("circle.cut-spot")).toHaveLength(1);
    expect(svg.querySelector("path.about-outline")?.getAttribute("d")).toMatch(/^M/);
    expect(svg.querySelector("path.wood")).not.toBeNull();
    expect(svg.querySelector("path.face")).not.toBeNull();
    expect(container.querySelector("figcaption")?.textContent).toBe("FQQF");
  });

  it("draws no ring for a feather edge, and adds the note to the caption", () => {
    const { container } = render(<CaseFigure figure={profileFromCode("B")} note="as drawn" />);
    expect(container.querySelectorAll("circle.cut-spot")).toHaveLength(0);
    expect(container.querySelector("figcaption")?.textContent).toBe("B, as drawn");
    expect(container.querySelector("figcaption")?.getAttribute("style")).toBe(
      `padding-inline-start: ${String(ABOUT_FIGURE.margin * ABOUT_FIGURE.ppi)}px;`,
    );
  });

  it("sizes the drawing to the profile, the face run and the margins at its scale", () => {
    render(<CaseFigure figure={profileFromCode("B")} note={undefined} />);
    const svg = screen.getByRole("img", { name: "Drawing of B" });
    const width = (0.25 + ABOUT_FIGURE.faceRun + 2 * ABOUT_FIGURE.margin) * ABOUT_FIGURE.ppi;
    expect(svg.getAttribute("width")).toBe(String(Math.round(width)));
    expect(svg.getAttribute("viewBox")).toBe(
      `0 0 ${svg.getAttribute("width") ?? ""} ${svg.getAttribute("height") ?? ""}`,
    );
  });
});
