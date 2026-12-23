import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { waitFor } from "@testing-library/react";
import { within } from "@testing-library/react";
import type { BoundFunctions } from "@testing-library/react";
import type { queries } from "@testing-library/react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { browserStore } from "dtaw-common";
import { localStorageArea } from "dtaw-common";
import { PHONE_SCREEN } from "dtaw-common";
import type { Side } from "../../src/core/sides";
import { App } from "../../src/ui/App";
import { PROFILE_APP } from "../../src/ui/profiles/profileApp";
import { markVisit } from "../../src/ui/profiles/visit";
import { visitStart } from "../../src/ui/profiles/visit";
import { SCREEN_LAYOUT } from "../../src/ui/drawing/screenLayout";
import { dragOnto } from "../support/dragging";
import { letGo } from "../support/dragging";
import { moveOver } from "../support/dragging";
import { press } from "../support/dragging";
import { mediaQuery } from "../support/mediaQuery";
import { nth } from "../support/queries";
import { queryRequired } from "../support/queries";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function name(): string | null {
  return document.querySelector(".profile-summary .title-text")?.textContent ?? null;
}

function selectedCard(): HTMLElement | null {
  return screen.queryByRole("article", { current: true });
}

function titles(): ReadonlyArray<string> {
  return screen.getAllByRole("article").map((a) => a.getAttribute("aria-label") ?? "");
}

const SAMPLE_NAME = "FILLET and REVERSE OGEE with FILLET (FRF)";

const store = browserStore(localStorageArea, PROFILE_APP);

async function keep(saved: string, text: string): Promise<void> {
  const record = await store.save({ name: saved, text });
  markVisit();
  visitStart().preferences.setOpenId(record.id);
}

function profileText(elements: ReadonlyArray<string>): string {
  return JSON.stringify({
    format: "molding-profile",
    version: 3,
    elements: elements.map((type) => ({ type })),
  });
}

function header(): HTMLElement {
  const found = document.querySelector(".dtaw-header-title");
  if (!(found instanceof HTMLElement)) throw new Error("No header title.");
  return found;
}

function tools(): BoundFunctions<typeof queries> {
  return within(screen.getByRole("region", { name: "Profile tools" }));
}

function status(): string | null {
  return within(header()).getByRole("status").textContent;
}

function undoable(): boolean {
  return !screen.getByRole<HTMLButtonElement>("button", { name: "Undo" }).disabled;
}

async function named(dialog: string, value: string, submit: string): Promise<void> {
  const shown = within(await screen.findByRole("dialog", { name: dialog }));
  fireEvent.change(shown.getByRole("textbox", { name: "Name" }), { target: { value } });
  fireEvent.click(shown.getByRole("button", { name: submit }));
}

async function choose(dialog: string, choice: string): Promise<void> {
  const shown = within(await screen.findByRole("dialog", { name: dialog }));
  fireEvent.click(shown.getByRole("button", { name: choice }));
}

function messageLine(): HTMLElement {
  const found = document.querySelector(".dtaw-message-bar .dtaw-message");
  if (!(found instanceof HTMLElement)) throw new Error("No message line.");
  return found;
}

async function ready(): Promise<void> {
  render(<App />);
  await screen.findByRole("region", { name: "Profile tools" });
}

async function savedNames(): Promise<ReadonlyArray<string>> {
  return (await store.list()).map(({ name: saved }) => saved);
}

describe("App", () => {
  it("opens the sample untitled, and its first Save asks for a name, offering its code", async () => {
    await ready();
    expect(name()).toBe(SAMPLE_NAME);
    expect(within(header()).getByRole("button", { name: "Rename Untitled" })).toBeTruthy();
    expect(status()).toBe("Not saved");
    expect(tools().getByRole<HTMLButtonElement>("button", { name: "Save" }).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Bead B" }));
    expect(within(header()).getByRole("img", { name: "Unsaved changes" })).toBeTruthy();
    fireEvent.click(tools().getByRole("button", { name: "Save" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Save profile as" }));
    expect(dialog.getByRole<HTMLInputElement>("textbox", { name: "Name" }).value).toBe("FRBF");
    fireEvent.click(dialog.getByRole("button", { name: "Save" }));
    expect(await within(header()).findByRole("button", { name: "Rename FRBF" })).toBeTruthy();
    expect(status()).toBe("Saved");
    expect(await savedNames()).toEqual(["FRBF"]);
    expect(undoable()).toBe(true);
  });

  it("renames the open profile from its name in the header", async () => {
    await keep("Cove", profileText(["cove"]));
    await ready();
    fireEvent.click(within(header()).getByRole("button", { name: "Rename Cove" }));
    const field = within(header()).getByRole("textbox", { name: "Profile name" });
    fireEvent.change(field, { target: { value: "Cornice" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(await within(header()).findByRole("button", { name: "Rename Cornice" })).toBeTruthy();
    expect(await savedNames()).toEqual(["Cornice"]);
  });

  it("renames with the Rename button too", async () => {
    await keep("Cove", profileText(["cove"]));
    await ready();
    fireEvent.click(tools().getByRole("button", { name: "Rename" }));
    await named("Rename profile", "Cornice", "Rename");
    expect(await within(header()).findByRole("button", { name: "Rename Cornice" })).toBeTruthy();
  });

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

  it("opens the profile open on the last visit", async () => {
    await keep("Quirked", profileText(["quirk", "ogee"]));
    await ready();
    expect(titles()).toEqual(["01 QUIRK Q", "02 OGEE O"]);
    expect(within(header()).getByRole("button", { name: "Rename Quirked" })).toBeTruthy();
    expect(status()).toBe("Saved");
    expect(undoable()).toBe(false);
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

  it("starts a new saved profile from a code, asking about unsaved changes first", async () => {
    await keep("Cove", profileText(["cove"]));
    await ready();
    fireEvent.click(screen.getByRole("button", { name: "Bead B" }));
    fireEvent.change(screen.getByLabelText("Start from a code"), { target: { value: " QOB " } });
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    await choose("Unsaved changes", "Cancel");
    expect(within(header()).getByRole("button", { name: "Rename Cove" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    await choose("Unsaved changes", "Don’t save");
    expect(await within(header()).findByRole("button", { name: "Rename QOB" })).toBeTruthy();
    expect(name()).toBe("QUIRK OGEE with BEAD (QOB)");
    expect(status()).toBe("Saved");
    expect(undoable()).toBe(false);
    expect([...(await savedNames())].sort()).toEqual(["Cove", "QOB"]);
    const cove = (await store.list()).find((record) => record.name === "Cove");
    expect(cove === undefined ? undefined : (await store.load(cove.id)).text).toBe(
      profileText(["cove"]),
    );
  });

  it("shows a code it can't read as an error until dismissed", async () => {
    await ready();
    fireEvent.change(screen.getByLabelText("Start from a code"), { target: { value: "QxB" } });
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(messageLine().textContent).toBe(
      'Position 2: "x" isn\'t an element letter or a modifier.',
    );
    expect(messageLine().className).toBe("dtaw-message dtaw-level-err");
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(messageLine().textContent).toBe("");
    expect(name()).toBe(SAMPLE_NAME);
  });

  it("starts a new, empty profile under the name New asks for", async () => {
    await ready();
    fireEvent.click(tools().getByRole("button", { name: "New" }));
    await named("New profile", "Blank", "Create");
    expect(await within(header()).findByRole("button", { name: "Rename Blank" })).toBeTruthy();
    expect(name()).toBe("(empty profile) (none)");
    expect(await savedNames()).toEqual(["Blank"]);
  });

  it("saves a copy under a new name, leaving the original as last saved", async () => {
    await keep("Cove", profileText(["cove"]));
    await ready();
    fireEvent.click(screen.getByRole("button", { name: "Bead B" }));
    fireEvent.click(tools().getByRole("button", { name: "Save as" }));
    await named("Save profile as", "Cove and bead", "Save");
    expect(
      await within(header()).findByRole("button", { name: "Rename Cove and bead" }),
    ).toBeTruthy();
    expect(status()).toBe("Saved");
    expect(undoable()).toBe(true);
    const texts = await Promise.all(
      (await store.list()).map(async ({ id, name: saved }) => [saved, (await store.load(id)).text]),
    );
    expect(texts.map(([saved]) => saved)).toEqual(["Cove and bead", "Cove"]);
    expect(texts[1]?.[1]).not.toContain("BEAD");
  });

  it("deletes the open profile and goes back to the sample, untitled", async () => {
    await keep("Cove", profileText(["cove"]));
    await ready();
    fireEvent.click(screen.getByRole("button", { name: "Bead B" }));
    fireEvent.click(tools().getByRole("button", { name: "Delete" }));
    await choose("Delete profile", "Delete");
    await choose("Unsaved changes", "Don’t save");
    expect(await within(header()).findByRole("button", { name: "Rename Untitled" })).toBeTruthy();
    expect(name()).toBe(SAMPLE_NAME);
    expect(undoable()).toBe(false);
    expect(await savedNames()).toEqual([]);
  });

  it("opens a saved profile from Open, starting its history afresh", async () => {
    await store.save({ name: "Quirked", text: profileText(["quirk", "ogee"]) });
    await keep("Cove", profileText(["cove"]));
    await ready();
    fireEvent.click(tools().getByRole("button", { name: "Open" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Open profile" }));
    expect(await dialog.findByRole("button", { name: "Open “Cove”" })).toBeTruthy();
    fireEvent.click(dialog.getByRole("button", { name: "Open “Quirked”" }));
    expect(await within(header()).findByRole("button", { name: "Rename Quirked" })).toBeTruthy();
    expect(titles()).toEqual(["01 QUIRK Q", "02 OGEE O"]);
    expect(undoable()).toBe(false);
  });

  it("shows storage that is full as an error", async () => {
    await ready();
    vi.spyOn(window.localStorage, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    fireEvent.click(tools().getByRole("button", { name: "Save as" }));
    await named("Save profile as", "Cornice", "Save");
    await waitFor(() => {
      expect(tools().getByRole("alert").textContent).toMatch(/storage is full/);
    });
    expect(status()).toBe("Not saved");
  });

  it("shows a storage failure while starting from a code as an error", async () => {
    await ready();
    vi.spyOn(window.localStorage, "setItem").mockImplementation(() => {
      throw new Error("Disk broke.");
    });
    fireEvent.change(screen.getByLabelText("Start from a code"), { target: { value: "QOB" } });
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    await waitFor(() => {
      expect(messageLine().textContent).toBe("Disk broke.");
    });
    expect(messageLine().className).toBe("dtaw-message dtaw-level-err");
    expect(await savedNames()).toEqual([]);
  });

  it("shows a storage failure while renaming from the header as an error", async () => {
    await keep("Cove", profileText(["cove"]));
    await ready();
    vi.spyOn(window.localStorage, "setItem").mockImplementation(() => {
      throw new Error("Disk broke.");
    });
    fireEvent.click(within(header()).getByRole("button", { name: "Rename Cove" }));
    const field = within(header()).getByRole("textbox", { name: "Profile name" });
    fireEvent.change(field, { target: { value: "Cornice" } });
    fireEvent.keyDown(field, { key: "Enter" });
    await waitFor(() => {
      expect(messageLine().textContent).toBe("Disk broke.");
    });
    expect(messageLine().className).toBe("dtaw-message dtaw-level-err");
    expect(await savedNames()).toEqual(["Cove"]);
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

describe("App dragging", () => {
  function drawingSvg(): Element {
    return screen.getByRole("img", { name: /^Molding profile: / });
  }

  it("drags a palette element onto the drawing with a mouse, adding it once", async () => {
    await ready();
    const bead = screen.getByRole("button", { name: "Bead B" });
    dragOnto(bead, drawingSvg(), "mouse", 900);
    fireEvent.click(bead, { detail: 1 });
    expect(titles()).toEqual(["01 BEAD B", "02 FILLET F", "03 REVERSE OGEE R", "04 FILLET F"]);
    expect(undoable()).toBe(true);
  });

  it("drags a palette element held by a finger into the sequence at the board edge", async () => {
    await ready();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    press(screen.getByRole("button", { name: "Cove C" }), "touch");
    vi.advanceTimersByTime(SCREEN_LAYOUT.touchHoldMs);
    vi.useRealTimers();
    moveOver(screen.getByText("Board edge · drop here to add at the edge"));
    letGo();
    expect(titles().at(-1)).toBe("04 COVE C");
  });

  it("moves a card dragged by its grip onto another card, with a mouse or a finger", async () => {
    await ready();
    dragOnto(
      nth(screen.getAllByTitle("Drag to reorder"), 1),
      nth(screen.getAllByRole("article"), 0),
    );
    expect(titles()).toEqual(["01 REVERSE OGEE R", "02 FILLET F", "03 dropped FILLET dF"]);
    dragOnto(
      nth(screen.getAllByTitle("Drag to reorder"), 0),
      screen.getByText("Board edge · drop here to add at the edge"),
      "touch",
    );
    expect(titles()).toEqual(["01 FILLET F", "02 dropped FILLET dF", "03 REVERSE OGEE R"]);
  });

  it("cancels a drag on Escape, keeping the selection", async () => {
    await ready();
    press(nth(screen.getAllByTitle("Drag to reorder"), 2));
    moveOver(nth(screen.getAllByRole("article"), 0));
    fireEvent.keyDown(document.body, { key: "Escape" });
    letGo();
    expect(titles()).toEqual(["01 FILLET F", "02 REVERSE OGEE R", "03 FILLET F"]);
    expect(selectedCard()).not.toBeNull();
    expect(document.querySelector(".drag-ghost")).toBeNull();
  });
});

describe("App with a quirk at the board edge", () => {
  const NOTE = "A quirk needs an element on its board-edge side.";

  async function openOn(side: Side, elements: ReadonlyArray<string>): Promise<void> {
    const els = elements.map((type) => ({ type }));
    const sides =
      side === "left"
        ? { elements: els }
        : { elements: [{ type: "fillet" }], right: { mirror: false, elements: els } };
    await keep("Quirked", JSON.stringify({ format: "molding-profile", version: 3, ...sides }));
    await ready();
  }

  function cardsOf(side: Side): ReadonlyArray<HTMLElement> {
    const right = screen.queryByRole("region", { name: /Right side/ });
    const all = screen.getAllByRole("article");
    return all.filter((card) => (right?.contains(card) ?? false) === (side === "right"));
  }

  function noted(side: Side): ReadonlyArray<string | null> {
    const own = cardsOf(side).filter((card) => within(card).queryByText(NOTE) !== null);
    expect(screen.queryAllByText(NOTE)).toHaveLength(own.length);
    return own.map((card) => card.getAttribute("aria-label"));
  }

  function grip(side: Side, k: number): HTMLElement {
    return within(nth(cardsOf(side), k)).getByTitle("Drag to reorder");
  }

  function click(side: Side, k: number, button: string): void {
    fireEvent.click(within(nth(cardsOf(side), k)).getByRole("button", { name: button }));
  }

  describe.each([
    { side: "left", edge: /^Board edge · / },
    { side: "right", edge: /^Right board edge · / },
  ] as const)("on the $side side", ({ side, edge }) => {
    it("notes a quirk dropped from the palette until an element is dropped after it", async () => {
      await openOn(side, ["ogee"]);
      expect(noted(side)).toEqual([]);
      dragOnto(screen.getByRole("button", { name: "Quirk Q" }), screen.getByText(edge));
      expect(noted(side)).toEqual(["02 QUIRK Q"]);
      dragOnto(screen.getByRole("button", { name: "Bead B" }), screen.getByText(edge));
      expect(noted(side)).toEqual([]);
    });

    it("notes a quirk dragged to the edge until it is dragged back", async () => {
      await openOn(side, ["quirk", "ogee"]);
      expect(noted(side)).toEqual([]);
      dragOnto(grip(side, 0), screen.getByText(edge));
      expect(noted(side)).toEqual(["02 QUIRK Q"]);
      dragOnto(grip(side, 1), nth(cardsOf(side), 0));
      expect(noted(side)).toEqual([]);
    });

    it("notes a quirk moved to the edge with its buttons until it is moved back", async () => {
      await openOn(side, ["quirk", "ogee"]);
      click(side, 0, "Move toward the board edge");
      expect(noted(side)).toEqual(["02 QUIRK Q"]);
      click(side, 1, "Move toward the inner side");
      expect(noted(side)).toEqual([]);
    });

    it("notes a quirk left at the edge when the element beside it is removed", async () => {
      await openOn(side, ["cove", "quirk", "ogee"]);
      expect(noted(side)).toEqual([]);
      click(side, 2, "Remove");
      expect(noted(side)).toEqual(["02 QUIRK Q"]);
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
      expect(noted(side)).toEqual([]);
    });

    it("notes a quirk opened at the edge, counting the note when its card is folded", async () => {
      await openOn(side, ["ogee", "quirk"]);
      expect(noted(side)).toEqual(["02 QUIRK Q"]);
      click(side, 1, "QUIRK Q");
      expect(noted(side)).toEqual([]);
      expect(nth(cardsOf(side), 1).textContent).toContain("! 1 note");
    });
  });

  it("notes the quirk of a code ending in Q, named as before, and its copy on the right", async () => {
    await ready();
    fireEvent.change(screen.getByLabelText("Start from a code"), { target: { value: "OQ" } });
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    await within(header()).findByRole("button", { name: "Rename OQ" });
    expect(name()).toBe("OGEE with QUIRK (OQ)");
    expect(noted("left")).toEqual(["02 QUIRK Q"]);
    fireEvent.click(screen.getByRole("radio", { name: "Two-sided" }));
    expect(screen.getAllByText(NOTE)).toHaveLength(2);
    click("left", 1, "Remove");
    expect(noted("right")).toEqual(["02 QUIRK Q"]);
  });
});

describe("App reading files", () => {
  async function pick(label: string, file: string, text: string): Promise<void> {
    fireEvent.click(tools().getByRole("button", { name: "Open" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Open profile" }));
    fireEvent.change(dialog.getByLabelText(label), {
      target: { files: [new File([text], file, { type: "application/json" })] },
    });
  }

  async function problem(): Promise<string> {
    const alerts = await screen.findAllByRole("alert");
    return alerts.map((a) => a.textContent).join(" ");
  }

  it("shows a file that isn't JSON as a problem", async () => {
    await ready();
    await pick("Open file…", "bad.json", "{ not json");
    expect(await problem()).toMatch(/Could not open bad\.json: That is not valid JSON/);
    expect(name()).toBe(SAMPLE_NAME);
  });

  it("shows a field of the wrong type as a problem", async () => {
    await ready();
    const text = JSON.stringify({
      format: "molding-profile",
      version: 3,
      elements: [{ type: "cove", width: "wide" }],
    });
    await pick("Open file…", "wrong.json", text);
    expect(await problem()).toMatch(/Could not open wrong\.json: Element 1: "width"/);
    expect(name()).toBe(SAMPLE_NAME);
  });

  it("shows a backup that isn't an object as a problem", async () => {
    await ready();
    await pick("Restore…", "list.json", "[]");
    expect(await problem()).toMatch(
      /Could not restore list\.json: A backup should be a JSON object/,
    );
  });

  it("starts afresh when the profile open last time can't be read", async () => {
    await keep("Broken", "{");
    await ready();
    expect(name()).toBe(SAMPLE_NAME);
    expect(await within(header()).findByRole("button", { name: "Rename Untitled" })).toBeTruthy();
  });
});

describe("App on the first load of a visit", () => {
  const ASKS = "Open a saved profile?";

  async function savedEarlier(saved: string, text: string): Promise<void> {
    await keep(saved, text);
    window.sessionStorage.clear();
  }

  async function reload(unmount: () => void): Promise<void> {
    unmount();
    await new Promise((resolve) => setTimeout(resolve, 0));
    render(<App />);
    await screen.findByRole("region", { name: "Profile tools" });
  }

  it("starts with the sample and asks nothing when no profile is saved, nor on reloading", async () => {
    const { unmount } = render(<App />);
    await screen.findByRole("region", { name: "Profile tools" });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByRole("dialog", { name: ASKS })).toBeNull();
    expect(name()).toBe(SAMPLE_NAME);
    await reload(unmount);
    expect(name()).toBe(SAMPLE_NAME);
  });

  it("asks over the sample, not the profile open last time, and opens the one chosen", async () => {
    await savedEarlier("Quirked", profileText(["quirk", "ogee"]));
    await savedEarlier("Cove", profileText(["cove"]));
    const { unmount } = render(<App />);
    const dialog = within(await screen.findByRole("dialog", { name: ASKS }));
    expect(name()).toBe(SAMPLE_NAME);
    expect(within(header()).getByRole("button", { name: "Rename Untitled" })).toBeTruthy();
    fireEvent.click(dialog.getByRole("button", { name: "Open “Quirked”" }));
    expect(await within(header()).findByRole("button", { name: "Rename Quirked" })).toBeTruthy();
    expect(screen.queryByRole("dialog", { name: ASKS })).toBeNull();
    await reload(unmount);
    expect(await within(header()).findByRole("button", { name: "Rename Quirked" })).toBeTruthy();
    expect(screen.queryByRole("dialog", { name: ASKS })).toBeNull();
  });

  it("keeps the sample when asked, and a reload in the same visit keeps it without asking", async () => {
    await savedEarlier("Cove", profileText(["cove"]));
    const { unmount } = render(<App />);
    const dialog = within(await screen.findByRole("dialog", { name: ASKS }));
    fireEvent.click(dialog.getByRole("button", { name: "Start with the sample" }));
    expect(screen.queryByRole("dialog", { name: ASKS })).toBeNull();
    await reload(unmount);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByRole("dialog", { name: ASKS })).toBeNull();
    expect(name()).toBe(SAMPLE_NAME);
    expect(within(header()).getByRole("button", { name: "Rename Untitled" })).toBeTruthy();
  });

  it("asks again on a new visit", async () => {
    await savedEarlier("Cove", profileText(["cove"]));
    const { unmount } = render(<App />);
    await screen.findByRole("dialog", { name: ASKS });
    unmount();
    window.sessionStorage.clear();
    render(<App />);
    expect(await screen.findByRole("dialog", { name: ASKS })).toBeTruthy();
  });
});

describe("App with spots that can't be cut", () => {
  const WOOD = "Can’t be cut: the wood between these two walls has no thickness.";
  const GROOVE = "Can’t be cut: this groove has no width at the bottom.";

  async function openWith(
    elements: ReadonlyArray<Readonly<Record<string, string | number>>>,
  ): Promise<void> {
    const text = JSON.stringify({ format: "molding-profile", version: 3, elements });
    await keep("Uncut", text);
    await ready();
  }

  function rings(): number {
    const svg = screen.getByRole("img", { name: /^Molding profile: / });
    return svg.querySelectorAll("circle.cut-spot").length;
  }

  function noted(text: string): ReadonlyArray<string | null> {
    return screen
      .getAllByRole("article")
      .filter((card) => within(card).queryByText(text) !== null)
      .map((card) => card.getAttribute("aria-label"));
  }

  it("marks two quirks side by side until a fillet goes between them, and back on undo", async () => {
    await openWith([{ type: "fillet" }, { type: "quirk" }, { type: "quirk" }, { type: "fillet" }]);
    expect(noted(WOOD)).toEqual(["02 QUIRK Q"]);
    expect(rings()).toBe(1);
    dragOnto(
      screen.getByRole("button", { name: "Fillet F" }),
      nth(screen.getAllByRole("article"), 2),
    );
    expect(titles()).toEqual([
      "01 FILLET F",
      "02 QUIRK Q",
      "03 FILLET F",
      "04 QUIRK Q",
      "05 FILLET F",
    ]);
    expect(noted(WOOD)).toEqual([]);
    expect(rings()).toBe(0);
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(noted(WOOD)).toEqual(["02 QUIRK Q"]);
    expect(rings()).toBe(1);
  });

  it("marks a quirk with no bottom width until its slider gives it one", async () => {
    await openWith([{ type: "fillet" }, { type: "quirk", bottomWidth: 0 }, { type: "fillet" }]);
    expect(noted(GROOVE)).toEqual(["02 QUIRK Q"]);
    const card = nth(screen.getAllByRole("article"), 1);
    fireEvent.change(within(card).getByRole("slider", { name: "Bottom width" }), {
      target: { value: String(1 / 32) },
    });
    expect(noted(GROOVE)).toEqual([]);
    expect(rings()).toBe(0);
  });

  it("saves a profile with a mark showing, as drawn", async () => {
    await openWith([{ type: "fillet" }, { type: "quirk" }, { type: "quirk" }, { type: "fillet" }]);
    expect(rings()).toBe(1);
    fireEvent.click(tools().getByRole("button", { name: "Save as" }));
    await named("Save profile as", "Kept", "Save");
    await waitFor(async () => {
      expect(await savedNames()).toContain("Kept");
    });
    const kept = (await store.list()).find((r) => r.name === "Kept");
    const text = kept === undefined ? undefined : (await store.load(kept.id)).text;
    expect(text).toMatch(/"quirk"[\s\S]*"quirk"/);
    expect(rings()).toBe(1);
  });
});

describe("App with a flute past a half circle in a file", () => {
  const FIX = { name: "Make it a half circle" };
  const FLUTE = { type: "flute", width: 0.25, depth: 0.25 };
  const BEAD = { type: "bead" };

  function depth(label: string): string {
    const card = within(screen.getByRole("article", { name: label }));
    return card.getByRole<HTMLInputElement>("slider", { name: "Depth" }).value;
  }

  it.each([
    ["on one side", { elements: [BEAD, FLUTE] }, "02 FLUTE H"],
    [
      "on the left of two sides",
      { elements: [BEAD, FLUTE], right: { mirror: false, elements: [BEAD] } },
      "02 FLUTE H",
    ],
    [
      "on the right side",
      { elements: [BEAD], right: { mirror: false, elements: [BEAD, FLUTE] } },
      "02 FLUTE H",
    ],
    [
      "in the center",
      { elements: [BEAD], right: { mirror: true, elements: [], center: FLUTE } },
      "Center Flute",
    ],
  ])("opens it as it is %s, and makes it a half circle in one step", async (_, sides, label) => {
    await keep("Deep", JSON.stringify({ format: "molding-profile", version: 3, ...sides }));
    await ready();
    expect(depth(label)).toBe("0.25");
    fireEvent.click(screen.getByRole("button", FIX));
    expect(depth(label)).toBe("0.125");
    expect(screen.queryByRole("button", FIX)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(depth(label)).toBe("0.25");
    expect(undoable()).toBe(false);
  });
});

describe("App with storage blocked", () => {
  function blockStorage(): () => void {
    const kept = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    const refuse = (): never => {
      throw new DOMException("The operation is insecure.", "SecurityError");
    };
    Object.defineProperty(window, "localStorage", { get: refuse, configurable: true });
    Object.defineProperty(globalThis, "localStorage", { get: refuse, configurable: true });
    return () => {
      if (kept === undefined) throw new Error("No local storage to put back.");
      Object.defineProperty(window, "localStorage", kept);
      Object.defineProperty(globalThis, "localStorage", kept);
    };
  }

  it("starts dark with the sample and says profiles can't be saved", async () => {
    const unblock = blockStorage();
    try {
      render(<App />);
      await screen.findByRole("region", { name: "Profile tools" });
      expect(document.documentElement.dataset["theme"]).toBe("dark");
      expect(name()).toBe(SAMPLE_NAME);
      fireEvent.click(screen.getByRole("button", { name: "Light mode" }));
      expect(document.documentElement.dataset["theme"]).toBe("light");
      fireEvent.click(tools().getByRole("button", { name: "Save as" }));
      await named("Save profile as", "Cornice", "Save");
      await waitFor(() => {
        expect(tools().getByRole("alert").textContent).toMatch(
          /blocks storage for this site, so your profiles can’t be saved/,
        );
      });
    } finally {
      unblock();
    }
  });
});

describe("App at the board face", () => {
  const PPI = 192;

  function step(): HTMLInputElement {
    const [card] = screen.getAllByRole("article", { current: true });
    if (card === undefined) throw new Error("Nothing is selected.");
    return within(card).getByLabelText<HTMLInputElement>(/^Step/);
  }

  function readout(slider: HTMLInputElement): string | null {
    return slider.parentElement?.querySelector("output")?.textContent ?? null;
  }

  function handle(which: string): Element {
    return queryRequired(document, `.handle-${which}`, SVGElement);
  }

  it("stops the Step slider at the face, marking it and the handle, until it comes back", async () => {
    await ready();
    fireEvent.pointerDown(step());
    fireEvent.change(step(), { target: { value: "0.75" } });
    expect(step().value).toBe("0.0625");
    expect(readout(step())).toBe("↑ 1⁄16″ at the face");
    expect(handle("step").getAttribute("class")).toBe("handle handle-step stopped");
    fireEvent.click(step());
    expect(readout(step())).toBe("↑ 1⁄16″ at the face");
    fireEvent.change(step(), { target: { value: "-0.25" } });
    expect(readout(step())).toBe("↓ 1⁄4″");
    expect(document.querySelector(".stop-bar")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(readout(step())).toBe("↑ 1⁄16″");
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(readout(step())).toBe("↓ 1⁄16″");
    expect(undoable()).toBe(false);
  });

  it("stops the arrow keys at the face, adding no undo step for a press that can't move", async () => {
    await ready();
    fireEvent.change(step(), { target: { value: "0.0625" } });
    expect(readout(step())).toBe("↑ 1⁄16″");
    fireEvent.focus(step());
    fireEvent.change(step(), { target: { value: "0.125" } });
    expect(step().value).toBe("0.0625");
    expect(readout(step())).toBe("↑ 1⁄16″ at the face");
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(undoable()).toBe(false);
  });

  it.each(["mouse", "touch"])(
    "stops the step handle dragged by %s, as one undo step",
    async (pointerType) => {
      await ready();
      const svg = screen.getByRole("img", { name: /^Molding profile: / });
      const at = (clientY: number): PointerEventInit => ({
        pointerType,
        button: 0,
        clientX: 0,
        clientY,
      });
      fireEvent.pointerDown(handle("step"), at(500));
      fireEvent.pointerMove(svg, at(500 + PPI / 8));
      fireEvent.pointerMove(svg, at(100));
      fireEvent.pointerUp(svg, at(100));
      expect(step().value).toBe("0.0625");
      expect(handle("step").getAttribute("class")).toMatch(/stopped/);
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
      expect(readout(step())).toBe("↓ 1⁄16″");
      expect(undoable()).toBe(false);
    },
  );

  it("stops the size slider and the resize handles at the face", async () => {
    await keep(
      "Low",
      JSON.stringify({
        format: "molding-profile",
        version: 3,
        elements: [
          { type: "bead", width: 1, height: 0.0625, step: -0.25 },
          { type: "fillet" },
        ].reverse(),
      }),
    );
    render(<App />);
    fireEvent.click(await screen.findByRole("article", { name: /^02/ }));
    const card = within(screen.getByRole("article", { current: true }));
    const height = card.getByLabelText<HTMLInputElement>("Height");
    fireEvent.change(height, { target: { value: "0.5" } });
    expect(height.value).toBe("0.25");
    expect(readout(height)).toBe("1⁄4″ at the face");
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    const svg = screen.getByRole("img", { name: /^Molding profile: / });
    const corner = queryRequired(
      document,
      '[class*="handle-bottom-right"], [class*="handle-top-right"]',
      SVGElement,
    );
    const up = corner.getAttribute("class")?.includes("top") === true ? -1 : 1;
    fireEvent.pointerDown(corner, { button: 0, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(svg, { clientX: 0, clientY: up * PPI });
    expect(Number(height.value)).toBeLessThanOrEqual(0.25);
    expect(readout(height)).toMatch(/at the face$/);
    expect(readout(card.getByLabelText<HTMLInputElement>("Width"))).toMatch(/at the face$/);
  });

  it("starts a palette element at the face, with its lowered step, as one undo step", async () => {
    await ready();
    fireEvent.click(screen.getByRole("article", { name: /^01/ }));
    fireEvent.click(screen.getByRole("button", { name: "Bead B" }));
    expect(titles()[1]).toBe("02 QUIRK BEAD QB");
    expect(readout(step())).toBe("↓ 1⁄16″");
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(titles()).toHaveLength(3);
  });

  it.each<readonly [string, () => void]>([
    [
      "Delete",
      (): void => {
        fireEvent.keyDown(window, { key: "Delete" });
      },
    ],
    [
      "the Remove button",
      (): void => {
        fireEvent.click(nth(screen.getAllByRole("button", { name: "Remove" }), 1));
      },
    ],
    [
      "the arrow toward the edge",
      (): void => {
        fireEvent.click(
          nth(screen.getAllByRole("button", { name: "Move toward the board edge" }), 1),
        );
      },
    ],
    [
      "dragging its card",
      (): void => {
        dragOnto(
          nth(screen.getAllByTitle("Drag to reorder"), 1),
          screen.getByText("Board edge · drop here to add at the edge"),
        );
      },
    ],
  ])("lowers what %s leaves above the face, as one undo step", async (_, take) => {
    await ready();
    const card = (at: number): HTMLElement => nth(screen.getAllByRole("article"), at);
    fireEvent.click(card(2));
    fireEvent.change(step(), { target: { value: "0.5" } });
    expect(readout(step())).toBe("↑ 1⁄2″");
    fireEvent.click(card(1));
    take();
    fireEvent.click(card(1));
    expect(readout(step())).toBe("↑ 1⁄16″");
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(titles()).toHaveLength(3);
    fireEvent.click(card(2));
    expect(readout(step())).toBe("↑ 1⁄2″");
  });
});
