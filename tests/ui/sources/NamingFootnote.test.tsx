import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { FootnoteMark } from "../../../src/ui/sources/NamingFootnote";
import { NamingFootnote } from "../../../src/ui/sources/NamingFootnote";

describe("NamingFootnote", () => {
  it("credits the names and codes to Whelan, as the target of the marks", () => {
    render(
      <>
        <FootnoteMark />
        <NamingFootnote />
      </>,
    );
    const note = document.getElementById("naming-note");
    expect(note?.textContent).toMatch(/^‡ Names and codes follow John Whelan’s systematic naming/);
    expect(note?.textContent).toMatch(/John Whelan’s systematic naming \(The Wooden Plane, 1993/);
    expect(screen.getByRole("link", { name: "About the names and codes" }).textContent).toBe("‡");
    expect(screen.getByRole("link", { name: "The Wooden Plane" }).getAttribute("href")).toBe(
      "https://search.worldcat.org/title/29742201",
    );
  });

  it("tells when its mark is followed", () => {
    const onFollow = vi.fn();
    render(<FootnoteMark onFollow={onFollow} />);
    fireEvent.click(screen.getByRole("link", { name: "About the names and codes" }));
    expect(onFollow).toHaveBeenCalledOnce();
  });
});
