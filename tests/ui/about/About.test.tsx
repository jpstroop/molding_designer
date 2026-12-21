import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { within } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { AboutLink } from "../../../src/ui/about/About";
import { AboutView } from "../../../src/ui/about/About";

function page(): HTMLElement {
  return screen.getByRole("region", { name: "About" });
}

describe("AboutLink", () => {
  it("goes to its section by its address, focusing the heading there and scrolling to it", () => {
    render(
      <>
        <AboutLink section="raisedQuirk">Why?</AboutLink>
        <h4 id="about-raisedQuirk" tabIndex={-1}>
          A raised quirk
        </h4>
      </>,
    );
    const scrolled = vi.spyOn(Element.prototype, "scrollIntoView");
    const link = screen.getByRole("link", { name: "Why?" });
    expect(link.getAttribute("href")).toBe("#about-raisedQuirk");
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });
    link.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    expect(window.location.hash).toBe("#about-raisedQuirk");
    const heading = screen.getByRole("heading", { name: "A raised quirk" });
    expect(document.activeElement).toBe(heading);
    expect(scrolled.mock.contexts).toEqual([heading]);
    scrolled.mockRestore();
  });

  it("leaves a click with a modifier key, or another button, to the browser", () => {
    render(<AboutLink section="wall">Why?</AboutLink>);
    const link = screen.getByRole("link", { name: "Why?" });
    for (const init of [
      { metaKey: true },
      { ctrlKey: true },
      { shiftKey: true },
      { altKey: true },
      { button: 1 },
    ]) {
      const click = new MouseEvent("click", { bubbles: true, cancelable: true, ...init });
      link.addEventListener(
        "click",
        (ev) => {
          ev.preventDefault();
        },
        { once: true },
      );
      link.dispatchEvent(click);
      expect(window.location.hash).toBe("");
    }
  });
});

describe("AboutView", () => {
  it("opens at a section, focusing its heading, and moves between them", () => {
    const { rerender } = render(<AboutView section="groove" />);
    const view = within(page());
    expect(document.activeElement).toBe(
      view.getByRole("heading", { name: "A groove with no width" }),
    );
    rerender(<AboutView section="sources" />);
    expect(document.activeElement).toBe(view.getByRole("heading", { name: "Sources" }));
    rerender(<AboutView section="intro" />);
    expect(document.activeElement).toBe(view.getByRole("heading", { name: "About", level: 2 }));
  });

  it("holds the introduction, the contents, each cause and case with its drawing, and the sources", () => {
    render(<AboutView section="intro" />);
    const view = within(page());
    expect(view.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Why some shapes can’t be cut",
      "Cases you’ll meet",
      "Sources",
    ]);
    expect(view.getAllByRole("heading", { level: 4 }).map((h) => h.textContent)).toEqual([
      "A wall with no wood in it",
      "A groove with no width",
      "A feather edge",
      "Two quirks side by side",
      "A raised quirk",
      "A quirk beside the top of a cove",
      "A half circle bead with no quirk",
    ]);
    expect(view.getAllByRole("img").map((img) => img.getAttribute("aria-label"))).toEqual([
      "Drawing of FQdF",
      "Drawing of FQF",
      "Drawing of SQF",
      "Drawing of FQQF",
      "Drawing of FrQV",
      "Drawing of FQC",
      "Drawing of B",
    ]);
    const contents = within(view.getByRole("navigation", { name: "Contents" }));
    expect(contents.getAllByRole("link")).toHaveLength(10);
    expect(contents.getByRole("link", { name: "A feather edge" }).getAttribute("href")).toBe(
      "#about-featherEdge",
    );
    expect(view.getByText(/John Whelan’s systematic naming/)).toBeTruthy();
    expect(page().querySelectorAll(".bib > li").length).toBeGreaterThanOrEqual(16);
  });

  it("moves to a section from its contents, in place of the entry it was opened at", () => {
    window.history.replaceState(null, "", "/#about");
    const start = window.history.length;
    render(<AboutView section="intro" />);
    const contents = within(screen.getByRole("navigation", { name: "Contents" }));
    fireEvent.click(contents.getByRole("link", { name: "Two quirks side by side" }));
    expect(window.location.hash).toBe("#about-twoQuirks");
    expect(window.history.length).toBe(start);
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { name: "Two quirks side by side" }),
    );
  });

  it("goes back to the designer with Back", () => {
    window.history.replaceState(null, "", "/#about");
    render(<AboutView section="intro" />);
    fireEvent.click(screen.getByRole("button", { name: "Back to the designer" }));
    expect(window.location.hash).toBe("");
  });
});
