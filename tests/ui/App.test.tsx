import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { waitFor } from "@testing-library/react";
import { within } from "@testing-library/react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { App } from "../../src/ui/App";
import { localProfileStore } from "../../src/ui/state/localProfileStore";
import { OPEN_PROFILE_KEY } from "../../src/ui/state/openProfile";
import { THEME_STORAGE_KEY } from "../../src/ui/theme/theme";

afterEach(() => {
  vi.restoreAllMocks();
});

function name(): string | null {
  return document.querySelector(".profile-summary .title-text")?.textContent ?? null;
}

function titles(): ReadonlyArray<string> {
  return screen.getAllByRole("article").map((a) => a.getAttribute("aria-label") ?? "");
}

function store() {
  return localProfileStore(window.localStorage);
}

function header(): HTMLElement {
  const found = document.querySelector(".header-title");
  if (!(found instanceof HTMLElement)) throw new Error("No header title.");
  return found;
}

function messageLine(): HTMLElement {
  const found = document.querySelector(".message-bar .status");
  if (!(found instanceof HTMLElement)) throw new Error("No message line.");
  return found;
}

async function ready(): Promise<void> {
  render(<App />);
  await screen.findByRole("region", { name: "Profile tools" });
}

async function savedNames(): Promise<ReadonlyArray<string>> {
  return (await store().list()).map(({ name: saved }) => saved);
}

describe("App", () => {
  it("shows the sample, not saved, until its first change saves it under its code", async () => {
    await ready();
    expect(name()).toBe("FILLET and REVERSE OGEE with FILLET (FRF)");
    expect(within(header()).getByText("Sample")).toBeTruthy();
    expect(within(header()).getByRole("status").textContent).toBe("Not saved");
    expect(within(header()).queryByRole("button")).toBeNull();
    expect(await savedNames()).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Bead B" }));
    expect(await within(header()).findByRole("button", { name: "Rename FRBF" })).toBeTruthy();
    expect(within(header()).getByRole("status").textContent).toBe("Saved");
    expect(messageLine().textContent).toBe("Saved as “FRBF”. Click the name to rename it.");
    expect(await savedNames()).toEqual(["FRBF"]);
    expect(window.localStorage.getItem(OPEN_PROFILE_KEY)).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Cove C" }));
    await waitFor(async () => {
      expect((await store().list())[0]?.name).toBe("FRBF");
    });
  });

  it("renames the open profile from its name in the header", async () => {
    await ready();
    fireEvent.click(screen.getByRole("button", { name: "Bead B" }));
    fireEvent.click(await within(header()).findByRole("button", { name: "Rename FRBF" }));
    const field = within(header()).getByRole("textbox", { name: "Profile name" });
    fireEvent.change(field, { target: { value: "Cornice" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(await within(header()).findByRole("button", { name: "Rename Cornice" })).toBeTruthy();
    expect(await savedNames()).toEqual(["Cornice"]);
  });

  it("sets its theme on its own root, switches it and remembers it", async () => {
    window.localStorage.removeItem(THEME_STORAGE_KEY);
    const { container, unmount } = render(<App />);
    const root = container.querySelector(".molding-designer");
    expect(root?.getAttribute("data-theme")).toBe("dark");
    fireEvent.click(screen.getByRole("button", { name: "Light mode" }));
    expect(root?.getAttribute("data-theme")).toBe("light");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    expect(document.documentElement.dataset["theme"]).toBeUndefined();
    unmount();
    render(<App />);
    expect(screen.getByRole("button", { name: "Dark mode" })).toBeTruthy();
    window.localStorage.removeItem(THEME_STORAGE_KEY);
    await screen.findByRole("region", { name: "Profile tools" });
  });

  it("opens the profile saved last time", async () => {
    await store().save({
      name: "Quirked",
      text: '{"format": "molding-profile", "version": 3, "elements": [{"type": "quirk"}, {"type": "ogee"}]}',
    });
    await ready();
    expect(titles()).toEqual(["01 QUIRK Q", "02 OGEE O"]);
    expect(within(header()).getByRole("button", { name: "Rename Quirked" })).toBeTruthy();
    expect(within(header()).getByRole("status").textContent).toBe("Saved");
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Undo" }).disabled).toBe(true);
  });

  it("adds palette elements after the selection, or at the edge with nothing selected", async () => {
    await ready();
    fireEvent.click(screen.getByRole("button", { name: "Bead B" }));
    expect(titles()[2]).toBe("03 BEAD B");
    fireEvent.click(screen.getAllByRole("button", { name: "Remove" })[2] as HTMLElement);
    fireEvent.click(screen.getByRole("button", { name: "Cove C" }));
    expect(titles().at(-1)).toBe("04 COVE C");
  });

  it("undoes and redoes with the buttons and the keyboard, but not while typing", async () => {
    await ready();
    const sample = "FILLET and REVERSE OGEE with FILLET (FRF)";
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Bead B" }));
    const changed = name();
    expect(changed).not.toBe(sample);
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(name()).toBe(sample);
    fireEvent.click(screen.getByRole("button", { name: "Redo" }));
    expect(name()).toBe(changed);
    fireEvent.keyDown(window, { key: "z", metaKey: true });
    expect(name()).toBe(sample);
    fireEvent.keyDown(window, { key: "z", metaKey: true, shiftKey: true });
    expect(name()).toBe(changed);
    fireEvent.keyDown(window, { key: "a", metaKey: true });
    fireEvent.keyDown(screen.getByLabelText("Start from a code"), { key: "z", metaKey: true });
    expect(name()).toBe(changed);
  });

  it("starts a new saved profile from a code, keeping the one before", async () => {
    await ready();
    fireEvent.click(screen.getByRole("button", { name: "Bead B" }));
    await within(header()).findByRole("button", { name: "Rename FRBF" });
    fireEvent.change(screen.getByLabelText("Start from a code"), { target: { value: " QOB " } });
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(await within(header()).findByRole("button", { name: "Rename QOB" })).toBeTruthy();
    expect(name()).toBe("QUIRK OGEE with BEAD (QOB)");
    expect(messageLine().textContent).toBe("Started from QOB: 3 elements at default sizes.");
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Undo" }).disabled).toBe(true);
    expect([...(await savedNames())].sort()).toEqual(["FRBF", "QOB"]);
  });

  it("shows a code it can't read as an error until dismissed", async () => {
    await ready();
    fireEvent.change(screen.getByLabelText("Start from a code"), { target: { value: "QxB" } });
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(messageLine().textContent).toBe(
      'Position 2: "x" isn\'t an element letter or a modifier.',
    );
    expect(messageLine().className).toBe("status level-err");
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(messageLine().textContent).toBe("");
    expect(name()).toBe("FILLET and REVERSE OGEE with FILLET (FRF)");
  });

  it("starts a new, empty saved profile", async () => {
    await ready();
    fireEvent.click(screen.getByRole("button", { name: "New" }));
    expect(
      await within(header()).findByRole("button", { name: "Rename New profile" }),
    ).toBeTruthy();
    expect(name()).toBe("(empty profile) (none)");
    expect(messageLine().textContent).toBe("Started a new profile.");
    fireEvent.click(screen.getByRole("button", { name: "New" }));
    expect(
      await within(header()).findByRole("button", { name: "Rename New profile (2)" }),
    ).toBeTruthy();
  });

  it("saves the sample as new and opens its name to type over", async () => {
    await ready();
    fireEvent.click(screen.getByRole("button", { name: "Save as new" }));
    const field = await within(header()).findByRole<HTMLInputElement>("textbox", {
      name: "Profile name",
    });
    expect(field.value).toBe("FRF");
    expect(document.activeElement).toBe(field);
    expect(messageLine().textContent).toBe("");
    fireEvent.change(field, { target: { value: "Cornice" } });
    fireEvent.keyDown(field, { key: "Enter" });
    await within(header()).findByRole("button", { name: "Rename Cornice" });
    fireEvent.click(screen.getByRole("button", { name: "Bead B" }));
    fireEvent.click(screen.getByRole("button", { name: "Save as new" }));
    expect((await within(header()).findByRole<HTMLInputElement>("textbox")).value).toBe(
      "Cornice (2)",
    );
    fireEvent.keyDown(within(header()).getByRole("textbox"), { key: "Enter" });
    await within(header()).findByRole("button", { name: "Rename Cornice (2)" });
    fireEvent.click(screen.getByRole("button", { name: "Save as new" }));
    expect((await within(header()).findByRole<HTMLInputElement>("textbox")).value).toBe(
      "Cornice (3)",
    );
    expect([...(await savedNames())].sort()).toEqual(["Cornice", "Cornice (2)", "Cornice (3)"]);
  });

  it("leaves the name as it was when Save as new can't save", async () => {
    await ready();
    vi.spyOn(window.localStorage, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    fireEvent.click(screen.getByRole("button", { name: "Save as new" }));
    await waitFor(() => {
      expect(messageLine().textContent).toMatch(/storage is full/);
    });
    expect(within(header()).getByText("Sample")).toBeTruthy();
    expect(within(header()).queryByRole("textbox")).toBeNull();
  });

  it("shows storage that is full as an error", async () => {
    await ready();
    vi.spyOn(window.localStorage, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    fireEvent.click(screen.getByRole("button", { name: "Bead B" }));
    await waitFor(() => {
      expect(messageLine().textContent).toMatch(/storage is full/);
    });
    expect(messageLine().className).toBe("status level-err");
    expect(within(header()).getByRole("status").textContent).toBe("Not saved");
  });

  it("lists the saved profiles under My profiles", async () => {
    await store().save({
      name: "Cove",
      text: '{"format": "molding-profile", "version": 3, "elements": [{"type": "cove"}]}',
    });
    await ready();
    fireEvent.click(screen.getByRole("button", { name: "My profiles" }));
    const dialog = screen.getByRole("dialog", { name: "My profiles" });
    expect(await within(dialog).findByRole("button", { name: "Opened" })).toBeTruthy();
  });

  it("deselects with Escape, except while typing", async () => {
    await ready();
    fireEvent.keyDown(screen.getByLabelText("Start from a code"), { key: "Escape" });
    expect(document.querySelector(".card.selected")).not.toBeNull();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(document.querySelector(".card.selected")).toBeNull();
    expect(document.querySelector(".select-box")).toBeNull();
  });

  it("deselects on a press anywhere but an element, a card or a control", async () => {
    await ready();
    const selected = (): boolean => document.querySelector(".card.selected") !== null;
    fireEvent.pointerDown(screen.getByRole("button", { name: "Help" }), { button: 0 });
    fireEvent.pointerDown(document.querySelector(".card") as HTMLElement, { button: 0 });
    fireEvent.pointerDown(document.querySelector(".legend") as HTMLElement, { button: 2 });
    expect(selected()).toBe(true);
    fireEvent.pointerDown(document.querySelector(".legend") as HTMLElement, { button: 0 });
    expect(selected()).toBe(false);
  });

  it("leaves the profile alone while the help is open", async () => {
    await ready();
    fireEvent.click(screen.getByRole("button", { name: "Help" }));
    const help = screen.getByRole("heading", { name: "Editing" });
    fireEvent.keyDown(help, { key: "Delete" });
    fireEvent.keyDown(help, { key: "Escape" });
    fireEvent.pointerDown(help, { button: 0 });
    expect(name()).toBe("FILLET and REVERSE OGEE with FILLET (FRF)");
    expect(document.querySelector(".card.selected")).not.toBeNull();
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
    fireEvent.click(screen.getAllByRole("article")[0] as HTMLElement);
    fireEvent.keyDown(window, { key: "Backspace", metaKey: true });
    fireEvent.keyDown(screen.getByLabelText("Start from a code"), { key: "Backspace" });
    expect(name()).toBe("FILLET and dropped FILLET (FdF)");
    fireEvent.keyDown(window, { key: "Backspace" });
    expect(name()).toBe("FILLET (F)");
  });

  it("adds palette elements to the side of the selected element", async () => {
    await store().save({
      name: "Strip",
      text: JSON.stringify({
        format: "molding-profile",
        version: 3,
        elements: [{ type: "fillet" }],
        right: { mirror: false, elements: [{ type: "cove" }] },
      }),
    });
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
