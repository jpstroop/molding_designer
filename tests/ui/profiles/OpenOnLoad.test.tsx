import type { JSX } from "react";
import { useState } from "react";
import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { waitFor } from "@testing-library/react";
import { within } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { browserStore } from "dtaw-common";
import { localStorageArea } from "dtaw-common";
import { useDesignStorage } from "dtaw-common";
import { pageStorage } from "dtaw-common/testing";
import { OpenOnLoad } from "../../../src/ui/profiles/OpenOnLoad";
import { PROFILE_APP } from "../../../src/ui/profiles/profileApp";
import { visitStart } from "../../../src/ui/profiles/visit";
import type { ProfileSides } from "../../../src/ui/state/profileDescription";
import { describeProfile } from "../../../src/ui/state/profileDescription";
import { SAMPLE } from "../../../src/ui/state/sample";
import { COVE } from "../../support/profiles";
import { QOB } from "../../support/profiles";

const store = browserStore(localStorageArea, PROFILE_APP);

const TITLE = "Open a saved profile?";

function Loaded(): JSX.Element {
  const [profile, setProfile] = useState<ProfileSides>(SAMPLE);
  const [{ preferences }] = useState(visitStart);
  const storage = useDesignStorage({
    app: PROFILE_APP,
    document: profile,
    setDocument: setProfile,
    preferences,
  });
  return (
    <>
      <p data-testid="open">
        {storage.ready ? `${storage.name}: ${describeProfile(profile).defaultName}` : "starting"}
      </p>
      <OpenOnLoad storage={storage} />
    </>
  );
}

async function save(name: string, profile: ProfileSides, saved: string): Promise<void> {
  await store.save({ name, text: describeProfile(profile).json, saved });
}

async function saveTwo(): Promise<void> {
  await save("Cove", COVE, "2026-12-01T10:00:00.000Z");
  await save("Cornice", QOB, "2026-12-02T10:00:00.000Z");
}

function opened(): string | null {
  return screen.getByTestId("open").textContent;
}

async function asked(): Promise<HTMLDialogElement> {
  const dialog = await screen.findByRole("dialog", { name: TITLE });
  if (!(dialog instanceof HTMLDialogElement)) throw new Error("Not a dialog element.");
  return dialog;
}

function asking(): boolean {
  return screen.queryByRole("dialog", { name: TITLE }) !== null;
}

async function settled(): Promise<void> {
  await waitFor(() => {
    expect(opened()).not.toBe("starting");
  });
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe("OpenOnLoad", () => {
  it("asks nothing with no saved profiles, leaving the sample", async () => {
    render(<Loaded />);
    await settled();
    expect(asking()).toBe(false);
    expect(opened()).toBe("Untitled: FRF");
  });

  it("lists the saved profiles in a modal dialog, the most recently saved first", async () => {
    await saveTwo();
    render(<Loaded />);
    const dialog = await asked();
    expect(dialog.open).toBe(true);
    const items = within(dialog).getAllByRole("listitem");
    expect(items.map((item) => item.querySelector(".dtaw-saved-name")?.textContent)).toEqual([
      "Cornice",
      "Cove",
    ]);
    expect(opened()).toBe("Untitled: FRF");
  });

  it("asks in the narrow dialog", async () => {
    await saveTwo();
    render(<Loaded />);
    expect((await asked()).className).toBe("dtaw-dialog dtaw-dialog-narrow open-on-load");
  });

  it("opens the profile chosen and stops asking", async () => {
    await saveTwo();
    render(<Loaded />);
    fireEvent.click(within(await asked()).getByRole("button", { name: "Open “Cove”" }));
    expect(asking()).toBe(false);
    await waitFor(() => {
      expect(opened()).toBe("Cove: C");
    });
  });

  it("keeps the sample with Start with the sample", async () => {
    await saveTwo();
    render(<Loaded />);
    fireEvent.click(within(await asked()).getByRole("button", { name: "Start with the sample" }));
    expect(asking()).toBe(false);
    expect(opened()).toBe("Untitled: FRF");
  });

  it("keeps the sample on Escape", async () => {
    await saveTwo();
    render(<Loaded />);
    const cancel = new Event("cancel", { cancelable: true });
    fireEvent(await asked(), cancel);
    expect(cancel.defaultPrevented).toBe(true);
    expect(asking()).toBe(false);
    expect(opened()).toBe("Untitled: FRF");
  });

  it("keeps the sample on a press outside the panel, but not on one inside it", async () => {
    await saveTwo();
    render(<Loaded />);
    const dialog = await asked();
    fireEvent.click(within(dialog).getByRole("heading", { name: TITLE }));
    expect(asking()).toBe(true);
    fireEvent.click(dialog);
    expect(asking()).toBe(false);
    expect(opened()).toBe("Untitled: FRF");
  });

  it("asks nothing when the saved profiles can't be listed", async () => {
    await saveTwo();
    pageStorage.refuse("SecurityError");
    render(<Loaded />);
    await settled();
    expect(asking()).toBe(false);
  });
});
