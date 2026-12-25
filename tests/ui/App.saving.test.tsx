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
import { choose } from "dtaw-common/testing";
import { messageLine } from "dtaw-common/testing";
import { named } from "dtaw-common/testing";
import { pageStorage } from "dtaw-common/testing";
import { savedNames } from "dtaw-common/testing";
import { App } from "../../src/ui/App";
import { header } from "../support/app";
import { keep } from "../support/app";
import { name } from "../support/app";
import { profileText } from "../support/app";
import { ready } from "../support/app";
import { SAMPLE_NAME } from "../support/app";
import { status } from "../support/app";
import { store } from "../support/app";
import { titles } from "../support/app";
import { tools } from "../support/app";
import { undoable } from "../support/app";

afterEach(() => {
  vi.restoreAllMocks();
});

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
    expect(await savedNames(store)).toEqual(["FRBF"]);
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
    expect(await savedNames(store)).toEqual(["Cornice"]);
  });

  it("renames with the Rename button too", async () => {
    await keep("Cove", profileText(["cove"]));
    await ready();
    fireEvent.click(tools().getByRole("button", { name: "Rename" }));
    await named("Rename profile", "Cornice", "Rename");
    expect(await within(header()).findByRole("button", { name: "Rename Cornice" })).toBeTruthy();
  });

  it("opens the profile open on the last visit", async () => {
    await keep("Quirked", profileText(["quirk", "ogee"]));
    await ready();
    expect(titles()).toEqual(["01 QUIRK Q", "02 OGEE O"]);
    expect(within(header()).getByRole("button", { name: "Rename Quirked" })).toBeTruthy();
    expect(status()).toBe("Saved");
    expect(undoable()).toBe(false);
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
    expect([...(await savedNames(store))].sort()).toEqual(["Cove", "QOB"]);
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
    expect(await savedNames(store)).toEqual(["Blank"]);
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
    expect(await savedNames(store)).toEqual([]);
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
    pageStorage.refuse("QuotaExceededError", "writes");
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
    expect(await savedNames(store)).toEqual([]);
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
    expect(await savedNames(store)).toEqual(["Cove"]);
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
