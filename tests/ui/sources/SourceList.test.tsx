import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { SourceList } from "../../../src/ui/sources/SourceList";

describe("SourceList", () => {
  it("lists the bibliography with titles in italics, links and what each source is used for", () => {
    const { container } = render(<SourceList />);
    expect(container.querySelectorAll(".bib > li").length).toBeGreaterThanOrEqual(16);
    expect(screen.getByText("The Wooden Plane: Its History, Form, and Function").tagName).toBe(
      "EM",
    );
    const link = screen.getByRole("link", { name: /woodandshop\.com/ });
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    expect(link.getAttribute("target")).toBe("_blank");
    const notes = [...container.querySelectorAll(".bib-note")].map((n) => n.textContent);
    expect(notes).toContain("Used for: a plane cutting a full bead can't be sprung.");
  });
});
