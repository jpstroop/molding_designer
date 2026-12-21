import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { within } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { AboutButton } from "../../../src/ui/about/About";
import { AboutDialog } from "../../../src/ui/about/About";
import { AboutLink } from "../../../src/ui/about/About";
import { renderInDesigner } from "../../support/designer";
import { required } from "../../support/queries";

function dialog(): HTMLDialogElement {
  return required(document.querySelector("dialog.about"), HTMLDialogElement);
}

describe("AboutLink", () => {
  it("opens the About page at its section, focusing the heading there, and keeps the page put", () => {
    const { dispatch } = renderInDesigner(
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
    expect(dispatch).toHaveBeenCalledExactlyOnceWith({ type: "about", section: "raisedQuirk" });
    const heading = screen.getByRole("heading", { name: "A raised quirk" });
    expect(document.activeElement).toBe(heading);
    expect(scrolled.mock.contexts).toEqual([heading]);
    expect(scrolled).toHaveBeenCalledWith({ block: "start" });
    scrolled.mockRestore();
  });
});

describe("AboutButton", () => {
  it("opens the About page at its start, after anything it is given to do first", () => {
    const order: Array<string> = [];
    const onOpen = vi.fn(() => order.push("open"));
    const { dispatch } = renderInDesigner(<AboutButton onOpen={onOpen} />);
    dispatch.mockImplementation(() => order.push("dispatch"));
    fireEvent.click(screen.getByRole("button", { name: "About" }));
    expect(dispatch).toHaveBeenCalledExactlyOnceWith({ type: "about", section: "intro" });
    expect(order).toEqual(["open", "dispatch"]);
  });

  it("opens with nothing to do first", () => {
    const { dispatch } = renderInDesigner(<AboutButton />);
    fireEvent.click(screen.getByRole("button", { name: "About" }));
    expect(dispatch).toHaveBeenCalledExactlyOnceWith({ type: "about", section: "intro" });
  });
});

describe("AboutDialog", () => {
  it("stays closed and empty with no section, opens at one, focusing its heading, and moves between them", () => {
    const { rerender } = renderInDesigner(<AboutDialog section={undefined} />);
    expect(dialog().open).toBe(false);
    expect(dialog().querySelector(".about-text")).toBeNull();
    rerender(<AboutDialog section="groove" />);
    expect(dialog().open).toBe(true);
    const page = within(dialog());
    expect(document.activeElement).toBe(
      page.getByRole("heading", { name: "A groove with no width" }),
    );
    rerender(<AboutDialog section="sources" />);
    expect(dialog().open).toBe(true);
    expect(document.activeElement).toBe(page.getByRole("heading", { name: "Sources" }));
    rerender(<AboutDialog section="intro" />);
    expect(document.activeElement?.textContent).toMatch(/^The Molding Profile Designer is for/);
    rerender(<AboutDialog section={undefined} />);
    expect(dialog().open).toBe(false);
    expect(dialog().querySelector(".about-text")).toBeNull();
  });

  it("holds the introduction, the contents, each cause and case with its drawing, and the sources", () => {
    renderInDesigner(<AboutDialog section="intro" />);
    const page = within(dialog());
    expect(page.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Why some shapes can’t be cut",
      "Cases you’ll meet",
      "Sources",
    ]);
    expect(page.getAllByRole("heading", { level: 4 }).map((h) => h.textContent)).toEqual([
      "A wall with no wood in it",
      "A groove with no width",
      "A feather edge",
      "Two quirks side by side",
      "A raised quirk",
      "A quirk beside the top of a cove",
      "A half circle bead with no quirk",
    ]);
    expect(page.getAllByRole("img").map((img) => img.getAttribute("aria-label"))).toEqual([
      "Drawing of FQdF",
      "Drawing of FQF",
      "Drawing of SQF",
      "Drawing of FQQF",
      "Drawing of FrQV",
      "Drawing of FQC",
      "Drawing of B",
    ]);
    const contents = within(page.getByRole("navigation", { name: "Contents" }));
    expect(contents.getAllByRole("link")).toHaveLength(10);
    expect(contents.getByRole("link", { name: "A feather edge" }).getAttribute("href")).toBe(
      "#about-featherEdge",
    );
    expect(page.getByText(/John Whelan’s systematic naming/)).toBeTruthy();
    expect(dialog().querySelectorAll(".bib > li").length).toBeGreaterThanOrEqual(16);
  });

  it("moves to a section from its contents", () => {
    const { dispatch } = renderInDesigner(<AboutDialog section="intro" />);
    const contents = within(screen.getByRole("navigation", { name: "Contents" }));
    fireEvent.click(contents.getByRole("link", { name: "Two quirks side by side" }));
    expect(dispatch).toHaveBeenCalledExactlyOnceWith({ type: "about", section: "twoQuirks" });
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { name: "Two quirks side by side" }),
    );
  });

  it("closes with Close, Escape or a press outside its panel, but not inside it", () => {
    const { dispatch } = renderInDesigner(<AboutDialog section="intro" />);
    const closed = { type: "about", section: undefined };
    fireEvent.click(screen.getByRole("heading", { name: "Sources" }));
    expect(dispatch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(dispatch).toHaveBeenLastCalledWith(closed);
    const cancel = new Event("cancel", { cancelable: true });
    dialog().dispatchEvent(cancel);
    expect(cancel.defaultPrevented).toBe(true);
    expect(dispatch).toHaveBeenCalledTimes(2);
    fireEvent.click(dialog());
    expect(dispatch).toHaveBeenCalledTimes(3);
    expect(dispatch).toHaveBeenLastCalledWith(closed);
  });
});
