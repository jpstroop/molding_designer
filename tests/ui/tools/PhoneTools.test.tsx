import type { JSX } from "react";
import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { within } from "@testing-library/react";
import type { BoundFunctions } from "@testing-library/react";
import type { queries } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { Mock } from "vitest";
import { PHONE_SCREEN } from "dtaw-common";
import { useDesignStorage } from "dtaw-common";
import { createElements } from "../../../src/core/element";
import { ONE_SIDED } from "../../../src/core/sides";
import { PROFILE_APP } from "../../../src/ui/profiles/profileApp";
import type { History } from "../../../src/ui/state/history";
import { EMPTY_HISTORY } from "../../../src/ui/state/history";
import type { ProfileSides } from "../../../src/ui/state/profileDescription";
import { PhoneTools } from "../../../src/ui/tools/PhoneTools";
import { renderInDesigner } from "../../support/designer";
import { mediaQuery } from "../../support/mediaQuery";
import { required } from "../../support/queries";

const BEAD: ProfileSides = { left: createElements([{ type: "bead" }]), right: ONE_SIDED };
const EMPTY: ProfileSides = { left: [], right: ONE_SIDED };
const UNDOABLE: History = { ...EMPTY_HISTORY, past: [{ ...BEAD, selected: undefined }] };

function Harness({
  profile,
  onSeed,
}: {
  readonly profile: ProfileSides;
  readonly onSeed: (code: string) => void;
}): JSX.Element {
  const storage = useDesignStorage({ app: PROFILE_APP, document: profile, setDocument: vi.fn() });
  return (
    <PhoneTools
      storage={storage}
      name={<span className="dtaw-open-name">Shown name</span>}
      profile={profile}
      history={UNDOABLE}
      onSeed={onSeed}
    />
  );
}

async function setup(profile = BEAD): Promise<{ readonly dispatch: Mock; readonly onSeed: Mock }> {
  mediaQuery(PHONE_SCREEN, true);
  const onSeed = vi.fn();
  const { dispatch } = renderInDesigner(<Harness profile={profile} onSeed={onSeed} />);
  await screen.findByText("Shown name");
  return { dispatch, onSeed };
}

function row(): HTMLElement {
  return required(document.querySelector(".dtaw-toolbar-row"), HTMLElement);
}

function openMenu(): BoundFunctions<typeof queries> {
  fireEvent.click(within(row()).getByRole("button", { name: "Menu" }));
  return within(screen.getByRole("dialog", { name: "Menu" }));
}

function menuShown(): boolean {
  return screen.queryByRole("dialog", { name: "Menu" }) !== null;
}

function standInPrint(): ReadonlyArray<boolean> {
  const calls: Array<boolean> = [];
  Object.defineProperty(window, "print", {
    value: () => {
      calls.push(menuShown());
    },
    configurable: true,
  });
  return calls;
}

describe("PhoneTools", () => {
  it("shows the given name, Save, Undo, Redo and Menu in one row", async () => {
    await setup();
    expect(row().firstElementChild?.textContent).toBe("Shown name");
    expect(
      within(row())
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual(["Save", "Undo", "Redo", "Menu"]);
  });

  it("undoes from the row while its history has something to undo", async () => {
    const { dispatch } = await setup();
    expect(within(row()).getByRole("button", { name: "Redo" }).hasAttribute("disabled")).toBe(true);
    fireEvent.click(within(row()).getByRole("button", { name: "Undo" }));
    expect(dispatch).toHaveBeenCalledWith({ type: "undo" });
  });

  it("holds the file actions, then Start from a code, Print template, Help, About and the theme switch in its menu", async () => {
    await setup();
    const menu = openMenu();
    expect(
      menu
        .getAllByRole("button")
        .map((b) => b.getAttribute("aria-label") ?? b.textContent)
        .slice(1),
    ).toEqual([
      "New",
      "Open",
      "Save as",
      "Rename",
      "Delete",
      "Start",
      "Print template",
      "Help",
      "About",
      "Light mode",
    ]);
    expect(menu.getByRole("checkbox", { name: "Autosave" })).toBeTruthy();
    expect(menu.getByRole("textbox", { name: "Start from a code" })).toBeTruthy();
  });

  it("starts from a code in the menu, closing it first", async () => {
    const { onSeed } = await setup();
    const menu = openMenu();
    fireEvent.change(menu.getByRole("textbox", { name: "Start from a code" }), {
      target: { value: "QOB" },
    });
    onSeed.mockImplementation(() => {
      expect(menuShown()).toBe(true);
    });
    fireEvent.click(menu.getByRole("button", { name: "Start" }));
    expect(onSeed).toHaveBeenCalledExactlyOnceWith("QOB");
    expect(menuShown()).toBe(false);
  });

  it("prints from the menu, closing it", async () => {
    const calls = standInPrint();
    await setup();
    fireEvent.click(openMenu().getByRole("button", { name: "Print template" }));
    expect(calls).toEqual([true]);
    expect(menuShown()).toBe(false);
  });

  it("grays out Print template for an empty profile", async () => {
    await setup(EMPTY);
    const print = openMenu().getByRole<HTMLButtonElement>("button", { name: "Print template" });
    expect(print.disabled).toBe(true);
  });

  it("opens Help from the menu, and Escape in Help leaves the menu open", async () => {
    await setup();
    fireEvent.click(openMenu().getByRole("button", { name: "Help" }));
    const help = required(document.querySelector("dialog.help"), HTMLDialogElement);
    expect(help.open).toBe(true);
    fireEvent(help, new Event("cancel", { cancelable: true }));
    expect(menuShown()).toBe(true);
  });

  it("opens About from the menu, closing it", async () => {
    const { dispatch } = await setup();
    fireEvent.click(openMenu().getByRole("button", { name: "About" }));
    expect(dispatch).toHaveBeenCalledWith({ type: "about", section: "intro" });
    expect(menuShown()).toBe(false);
  });

  it("closes the menu when the code field's footnote is followed", async () => {
    await setup();
    fireEvent.click(openMenu().getByRole("link", { name: "About the names and codes" }));
    expect(menuShown()).toBe(false);
  });
});
