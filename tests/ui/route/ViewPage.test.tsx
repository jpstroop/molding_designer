import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { focusHeading } from "../../../src/ui/route/ViewPage";
import { ViewButton } from "../../../src/ui/route/ViewPage";
import { ViewPage } from "../../../src/ui/route/ViewPage";
import { takeOpener } from "../../../src/ui/route/viewRoute";

function page(): void {
  window.history.replaceState(null, "", "/#help");
  render(
    <ViewPage titleId="t" title="Help" className="help">
      <input type="text" aria-label="Field" />
      <dialog open>
        <button type="button">Inside</button>
      </dialog>
    </ViewPage>,
  );
}

describe("ViewPage", () => {
  it("shows its title and content as a region, and goes back to the designer with Back", () => {
    page();
    const region = screen.getByRole("region", { name: "Help" });
    expect(region.className).toBe("dtaw-panel view-page help");
    expect(screen.getByRole("heading", { name: "Help", level: 2 }).id).toBe("t");
    const back = screen.getByRole("button", { name: "Back to the designer" });
    expect(back.textContent).toBe("Back");
    fireEvent.click(back);
    expect(window.location.hash).toBe("");
  });

  it("goes back with Escape, but not while typing or in an open dialog, nor for other keys", () => {
    page();
    fireEvent.keyDown(screen.getByRole("textbox", { name: "Field" }), { key: "Escape" });
    fireEvent.keyDown(screen.getByRole("button", { name: "Inside" }), { key: "Escape" });
    fireEvent.keyDown(document.body, { key: "Enter" });
    expect(window.location.hash).toBe("#help");
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(window.location.hash).toBe("");
  });

  it("stops listening for Escape once it is gone", () => {
    window.history.replaceState(null, "", "/#help");
    const { unmount } = render(
      <ViewPage titleId="t" title="Help" className="help">
        <p>Text</p>
      </ViewPage>,
    );
    unmount();
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(window.location.hash).toBe("#help");
  });
});

describe("ViewButton", () => {
  it("shows its view, after anything it is given to do first", () => {
    const order: Array<string> = [];
    const onOpen = vi.fn(() => order.push(window.location.hash));
    render(
      <ViewButton route={{ view: "about", section: "intro" }} label="About" onOpen={onOpen} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "About" }));
    expect(order).toEqual([""]);
    expect(window.location.hash).toBe("#about");
  });

  it("shows its view with nothing to do first, and comes back to itself", () => {
    render(<ViewButton route={{ view: "help" }} label="Help" />);
    fireEvent.click(screen.getByRole("button", { name: "Help" }));
    expect(window.location.hash).toBe("#help");
    expect(takeOpener()).toBe(screen.getByRole("button", { name: "Help" }));
  });

  it("comes back to the control it is given, found before what it does first", () => {
    render(<button type="button">Menu</button>);
    const menu = screen.getByRole("button", { name: "Menu" });
    const order: Array<string> = [];
    render(
      <ViewButton
        route={{ view: "help" }}
        label="Help"
        returnTo={() => {
          order.push("returnTo");
          return menu;
        }}
        onOpen={() => order.push("open")}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Help" }));
    expect(order).toEqual(["returnTo", "open"]);
    expect(takeOpener()).toBe(menu);
  });
});

describe("focusHeading", () => {
  it("focuses the heading and scrolls it to the top, and does nothing for one not shown", () => {
    render(
      <h2 id="h" tabIndex={-1}>
        Title
      </h2>,
    );
    const scrolled = vi.spyOn(Element.prototype, "scrollIntoView");
    focusHeading("missing");
    expect(scrolled).not.toHaveBeenCalled();
    focusHeading("h");
    expect(document.activeElement?.id).toBe("h");
    expect(scrolled).toHaveBeenCalledExactlyOnceWith({ block: "start" });
    scrolled.mockRestore();
  });

  it("scrolls a view's whole page to the top for its title", () => {
    page();
    const scrolled = vi.spyOn(Element.prototype, "scrollIntoView");
    focusHeading("t");
    expect(document.activeElement?.id).toBe("t");
    expect(scrolled.mock.contexts).toEqual([screen.getByRole("region", { name: "Help" })]);
    scrolled.mockRestore();
  });
});
