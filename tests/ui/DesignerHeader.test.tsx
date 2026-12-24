import { act } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { within } from "@testing-library/react";
import type { BoundFunctions } from "@testing-library/react";
import type { queries } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { PHONE_SCREEN } from "dtaw-common";
import { App } from "../../src/ui/App";
import { mediaQuery } from "../support/mediaQuery";
import { required } from "../support/queries";

async function ready(): Promise<void> {
  render(<App />);
  await screen.findByRole("img", { name: /^Molding profile: / });
}

function header(): BoundFunctions<typeof queries> {
  return within(required(document.querySelector(".dtaw-header"), HTMLElement));
}

function row(): HTMLElement {
  return required(document.querySelector(".dtaw-toolbar-row"), HTMLElement);
}

function rowButtons(): ReadonlyArray<string> {
  return within(row())
    .getAllByRole("button")
    .map((b) => b.getAttribute("aria-label") ?? b.textContent);
}

function title(): string | null {
  return document.querySelector(".profile-summary .title-text")?.textContent ?? null;
}

describe("DesignerHeader in a wide window", () => {
  it("shows the title, the name and whether it is saved, and the theme switch, but no Help or About", async () => {
    await ready();
    expect(header().getByRole("heading", { level: 1 }).textContent).toBe(
      "Molding Profile Designer",
    );
    expect(header().getByRole("button", { name: "Rename Untitled" }).title).toBe(
      "Rename this profile",
    );
    expect(header().getByRole("status").textContent).toBe("Not saved");
    expect(header().queryByRole("button", { name: "Help" })).toBeNull();
    expect(header().queryByRole("button", { name: "About" })).toBeNull();
    expect(header().getByRole("button", { name: "Light mode" })).toBeTruthy();
    expect(header().queryByRole("button", { name: "Undo" })).toBeNull();
    expect(header().queryByRole("button", { name: "Menu" })).toBeNull();
    const tools = within(screen.getByRole("region", { name: "Profile tools" }));
    expect(tools.getByRole("button", { name: "Undo" })).toBeTruthy();
    expect(tools.getByRole("button", { name: "Save" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Profile" }).textContent).toContain("Print template");
  });
});

describe("DesignerHeader on a phone's screen", () => {
  it("puts the name, Save, Undo, Redo and Menu in one row, and nothing else", async () => {
    mediaQuery(PHONE_SCREEN, true);
    await ready();
    expect(rowButtons()).toEqual(["Rename Untitled", "Save", "Undo", "Redo", "Menu"]);
    expect(header().getAllByRole("button")).toHaveLength(5);
    expect(header().queryByRole("status")).toBeNull();
    expect(screen.queryByRole("region", { name: "Profile tools" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Print template" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Help" })).toBeNull();
    expect(screen.queryByLabelText("Start from a code")).toBeNull();
  });

  it("undoes and redoes from the row", async () => {
    mediaQuery(PHONE_SCREEN, true);
    await ready();
    const undo = within(row()).getByRole<HTMLButtonElement>("button", { name: "Undo" });
    const redo = within(row()).getByRole<HTMLButtonElement>("button", { name: "Redo" });
    expect([undo.disabled, redo.disabled]).toEqual([true, true]);
    const before = title();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    fireEvent.click(screen.getByRole("button", { name: "Bead B" }));
    expect(title()).not.toBe(before);
    expect(undo.disabled).toBe(false);
    fireEvent.click(undo);
    expect(title()).toBe(before);
    expect(redo.disabled).toBe(false);
    fireEvent.click(redo);
    expect(title()).not.toBe(before);
  });

  it("renames the profile from its name in the row", async () => {
    mediaQuery(PHONE_SCREEN, true);
    await ready();
    fireEvent.click(within(row()).getByRole("button", { name: "Rename Untitled" }));
    const field = within(row()).getByRole("textbox", { name: "Profile name" });
    fireEvent.change(field, { target: { value: "Cornice" } });
    fireEvent.keyDown(field, { key: "Enter" });
    fireEvent.blur(field);
    expect(await within(row()).findByRole("button", { name: "Rename Cornice" })).toBeTruthy();
  });

  it("moves the file actions between the row and the profile tools as the window changes", async () => {
    const media = mediaQuery(PHONE_SCREEN, false);
    await ready();
    expect(document.querySelector(".dtaw-toolbar-row")).toBeNull();
    act(() => {
      media.change(true);
    });
    expect(rowButtons()).toEqual(["Rename Untitled", "Save", "Undo", "Redo", "Menu"]);
    expect(screen.queryByRole("region", { name: "Profile tools" })).toBeNull();
    act(() => {
      media.change(false);
    });
    expect(document.querySelector(".dtaw-toolbar-row")).toBeNull();
    expect(screen.getByRole("region", { name: "Profile tools" })).toBeTruthy();
    expect(header().getByRole("button", { name: "Light mode" })).toBeTruthy();
  });
});
