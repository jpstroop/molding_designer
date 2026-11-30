import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { SourcesPanel } from "../../../src/ui/sources/SourcesPanel";

describe("SourcesPanel", () => {
  it("lists the bibliography with titles in italics and links", () => {
    const { container } = render(<SourcesPanel />);
    expect(container.querySelectorAll(".bib li").length).toBeGreaterThanOrEqual(11);
    expect(container.textContent).not.toContain("Used for");
    expect(screen.getByText("The Wooden Plane: Its History, Form, and Function").tagName).toBe(
      "EM",
    );
    const link = screen.getByRole("link", { name: /woodandshop\.com/ });
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  });
});
