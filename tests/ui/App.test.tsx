import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { within } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { PHONE_SCREEN } from "dtaw-common";
import { mediaQuery } from "dtaw-common/testing";
import { App } from "../../src/ui/App";
import { keep } from "../support/app";
import { name } from "../support/app";
import { profileText } from "../support/app";
import { ready } from "../support/app";
import { SAMPLE_NAME } from "../support/app";
import { selectedCard } from "../support/app";
import { titles } from "../support/app";
import { nth } from "../support/queries";

describe("App", () => {
  it("sets the page's theme, not its own, switches it and remembers it", async () => {
    const { container, unmount } = render(<App />);
    const root = container.querySelector(".molding-designer");
    expect(document.documentElement.dataset["theme"]).toBe("dark");
    fireEvent.click(screen.getByRole("button", { name: "Light mode" }));
    expect(document.documentElement.dataset["theme"]).toBe("light");
    expect(root?.hasAttribute("data-theme")).toBe(false);
    await screen.findByRole("region", { name: "Profile tools" });
    unmount();
    document.documentElement.removeAttribute("data-theme");
    render(<App />);
    expect(screen.getByRole("button", { name: "Dark mode" })).toBeTruthy();
    expect(document.documentElement.dataset["theme"]).toBe("light");
    await screen.findByRole("region", { name: "Profile tools" });
  });

  it("adds palette elements after the selection, or at the edge with nothing selected", async () => {
    await ready();
    fireEvent.click(screen.getByRole("button", { name: "Bead B" }));
    expect(titles()[2]).toBe("03 BEAD B");
    fireEvent.click(nth(screen.getAllByRole("button", { name: "Remove" }), 2));
    fireEvent.click(screen.getByRole("button", { name: "Cove C" }));
    expect(titles().at(-1)).toBe("04 COVE C");
  });

  it("undoes and redoes with the buttons and the keyboard, but not while typing", async () => {
    await ready();

    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Bead B" }));
    const changed = name();
    expect(changed).not.toBe(SAMPLE_NAME);
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(name()).toBe(SAMPLE_NAME);
    fireEvent.click(screen.getByRole("button", { name: "Redo" }));
    expect(name()).toBe(changed);
    fireEvent.keyDown(window, { key: "z", metaKey: true });
    expect(name()).toBe(SAMPLE_NAME);
    fireEvent.keyDown(window, { key: "z", metaKey: true, shiftKey: true });
    expect(name()).toBe(changed);
    fireEvent.keyDown(window, { key: "a", metaKey: true });
    fireEvent.keyDown(screen.getByLabelText("Start from a code"), { key: "z", metaKey: true });
    expect(name()).toBe(changed);
  });

  it("deselects with Escape, except while typing", async () => {
    await ready();
    fireEvent.keyDown(screen.getByLabelText("Start from a code"), { key: "Escape" });
    expect(selectedCard()).not.toBeNull();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(selectedCard()).toBeNull();
    expect(document.querySelector(".select-box")).toBeNull();
  });

  it("deselects on a press anywhere but an element, a card or a control", async () => {
    await ready();
    const legend = screen.getByText(/^Viewed from the rear of the plane/);
    fireEvent.pointerDown(screen.getByRole("button", { name: "Light mode" }), { button: 0 });
    fireEvent.pointerDown(nth(screen.getAllByRole("article"), 0), { button: 0 });
    fireEvent.pointerDown(legend, { button: 2 });
    expect(selectedCard()).not.toBeNull();
    fireEvent.pointerDown(legend, { button: 0 });
    expect(selectedCard()).toBeNull();
  });

  it("titles the page after the code while printing, so a saved PDF is named for it", async () => {
    document.title = "Molding Profile Designer";
    render(<App />);
    await screen.findByRole("region", { name: "Profile tools" });
    window.dispatchEvent(new Event("beforeprint"));
    expect(document.title).toBe("FRF_profile");
    window.dispatchEvent(new Event("afterprint"));
    expect(document.title).toBe("Molding Profile Designer");
  });

  it("stops titling the page once it is gone", async () => {
    document.title = "Molding Profile Designer";
    const { unmount } = render(<App />);
    await screen.findByRole("region", { name: "Profile tools" });
    unmount();
    window.dispatchEvent(new Event("beforeprint"));
    expect(document.title).toBe("Molding Profile Designer");
  });

  it("removes the selected element with Delete or Backspace, but not while typing", async () => {
    await ready();
    fireEvent.keyDown(window, { key: "Delete" });
    expect(name()).toBe("FILLET and dropped FILLET (FdF)");
    fireEvent.keyDown(window, { key: "Backspace" });
    expect(name()).toBe("FILLET and dropped FILLET (FdF)");
    fireEvent.click(nth(screen.getAllByRole("article"), 0));
    fireEvent.keyDown(window, { key: "Backspace", metaKey: true });
    fireEvent.keyDown(screen.getByLabelText("Start from a code"), { key: "Backspace" });
    expect(name()).toBe("FILLET and dropped FILLET (FdF)");
    fireEvent.keyDown(window, { key: "Backspace" });
    expect(name()).toBe("FILLET (F)");
  });

  it("adds palette elements to the side of the selected element", async () => {
    await keep(
      "Strip",
      JSON.stringify({
        format: "molding-profile",
        version: 3,
        elements: [{ type: "fillet" }],
        right: { mirror: false, elements: [{ type: "cove" }] },
      }),
    );
    await ready();
    const right = screen.getByRole("region", { name: /Right side/ });
    fireEvent.click(within(right).getByRole("article", { name: "01 COVE C" }));
    fireEvent.click(screen.getByRole("button", { name: "Bead B" }));
    expect(
      within(right)
        .getAllByRole("article")
        .map((a) => a.getAttribute("aria-label")),
    ).toEqual(["01 COVE C", "02 BEAD B"]);
    expect(name()).toBe("COVE with BEAD OPPOSITE FILLET (CB+F)");
    expect(document.querySelector(".profile-summary")?.textContent).toMatch(
      /wide × .* deep · 3 elements$/,
    );
  });

  it("switches between one-sided, mirrored and two-sided in the drawing's heading", async () => {
    await ready();
    const sides = screen.getByRole("radiogroup", { name: "Sides" });
    expect(within(sides).getByRole("radio", { checked: true }).textContent).toBe("One-sided");
    expect(screen.queryByRole("region", { name: /Right side/ })).toBeNull();
    fireEvent.click(within(sides).getByRole("radio", { name: "Mirrored" }));
    expect(screen.getByRole("heading", { name: /mirror of the left/ })).toBeTruthy();
    expect(document.querySelectorAll(".seg.mirror")).toHaveLength(3);
    fireEvent.click(within(sides).getByRole("radio", { name: "Two-sided" }));
    const right = screen.getByRole("region", { name: /Right side/ });
    expect(within(right).getAllByRole("article")).toHaveLength(3);
    fireEvent.click(within(sides).getByRole("radio", { name: "One-sided" }));
    expect(screen.queryByRole("region", { name: /Right side/ })).toBeNull();
  });
});

describe("App on a phone", () => {
  it("shows the larger-screen notice over the profile it reopens, and OK closes it", async () => {
    mediaQuery(PHONE_SCREEN, true);
    await keep("Cove", profileText(["cove"]));
    render(<App />);
    const notice = await screen.findByRole("dialog", { name: /works best on a laptop/ });
    expect(await screen.findByRole("button", { name: "Rename Cove" })).toBeTruthy();
    expect(name()).toBe("COVE (C)");
    fireEvent.click(within(notice).getByRole("button", { name: "OK" }));
    expect(screen.queryByRole("dialog", { name: /works best on a laptop/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    const menu = within(screen.getByRole("dialog", { name: "Menu" }));
    expect(menu.queryByRole("button", { name: "Help" })).toBeNull();
    expect(menu.queryByRole("button", { name: "About" })).toBeNull();
  });
});
