import { act } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { waitFor } from "@testing-library/react";
import { within } from "@testing-library/react";
import type { JSX } from "react";
import { useMemo } from "react";
import { useState } from "react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { createElements } from "../../../src/core/element";
import { parseCollection } from "../../../src/core/schema/collection";
import { serializeCollection } from "../../../src/core/schema/collection";
import { ONE_SIDED } from "../../../src/core/sides";
import { MyProfiles } from "../../../src/ui/profiles/MyProfiles";
import { SAMPLE } from "../../../src/ui/state/designer";
import type { ProfileSides } from "../../../src/ui/state/profileDocument";
import { describeProfile } from "../../../src/ui/state/profileDocument";
import type { ProfileStore } from "../../../src/ui/state/profileStore";
import { localProfileStore } from "../../../src/ui/state/localProfileStore";
import { useSavedProfiles } from "../../../src/ui/state/savedProfiles";
import { fixedClock } from "../state/memoryStorage";
import type { MemoryStorage } from "../state/memoryStorage";
import { memoryStorage } from "../state/memoryStorage";
import { COVE } from "../state/profiles";
import { QOB } from "../state/profiles";
import { textOf } from "../state/profiles";

afterEach(() => {
  vi.restoreAllMocks();
});

const small = COVE;
const large = QOB;

function Harness({
  store,
  opens,
}: {
  readonly store: ProfileStore;
  readonly opens: MemoryStorage;
}): JSX.Element {
  const [profile, setProfile] = useState<ProfileSides>(SAMPLE);
  const described = useMemo(() => describeProfile(profile), [profile]);
  const profiles = useSavedProfiles({
    store,
    storage: opens,
    json: described.json,
    defaultName: described.defaultName,
    show: setProfile,
    report: vi.fn(),
  });
  return (
    <>
      <output aria-label="Code">{described.defaultName}</output>
      {profiles.ready && <MyProfiles profiles={profiles} />}
    </>
  );
}

async function setUp(names: ReadonlyArray<string> = ["Small", "Large"]) {
  const storage = memoryStorage();
  const store = localProfileStore(storage, fixedClock());
  for (const [index, name] of names.entries()) {
    await store.save({ name, text: textOf(index === 0 ? small : large) });
  }
  render(<Harness store={store} opens={memoryStorage()} />);
  fireEvent.click(await screen.findByRole("button", { name: "My profiles" }));
  return { storage, store };
}

function dialog(): HTMLDialogElement {
  return screen.getByRole<HTMLDialogElement>("dialog", { hidden: true });
}

async function row(name: string): Promise<HTMLElement> {
  const list = await within(dialog()).findByRole("list", { name: "Saved profiles" });
  const found = within(list)
    .getAllByRole("listitem")
    .find((item) => item.querySelector(".profile-name")?.textContent === name);
  if (found === undefined) throw new Error(`No row for ${name}.`);
  return found;
}

function downloads(): Array<{ name: string; blob: Blob }> {
  const made: Array<Blob> = [];
  const saved: Array<{ name: string; blob: Blob }> = [];
  Object.defineProperty(URL, "createObjectURL", {
    value: (blob: Blob) => {
      made.push(blob);
      return "blob:test";
    },
    configurable: true,
  });
  Object.defineProperty(URL, "revokeObjectURL", { value: vi.fn(), configurable: true });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    const blob = made.at(-1);
    if (blob !== undefined) saved.push({ name: this.download, blob });
  });
  return saved;
}

describe("MyProfiles", () => {
  it("lists the saved profiles, newest first, marking the open one", async () => {
    await setUp();
    expect(dialog().open).toBe(true);
    const large = await row("Large");
    const items = within(dialog()).getAllByRole("listitem");
    expect(items[0]).toBe(large);
    expect(large.getAttribute("aria-current")).toBe("true");
    expect(within(large).getByRole<HTMLButtonElement>("button", { name: "Opened" }).disabled).toBe(
      true,
    );
    expect(within(large).queryByText("Open now")).toBeNull();
    expect(within(large).getByRole("button", { name: "Download" }).getAttribute("title")).toBe(
      "Save this profile as a file to keep or share.",
    );
    const small = await row("Small");
    expect(small.getAttribute("aria-current")).toBeNull();
    expect(small.querySelector("time")?.getAttribute("dateTime")).toBe("2026-12-01T10:01:00.000Z");
    expect(small.querySelector("time")?.textContent).toMatch(/^Changed /);
  });

  it("opens a profile and closes", async () => {
    await setUp();
    fireEvent.click(within(await row("Small")).getByRole("button", { name: "Open" }));
    expect(dialog().open).toBe(false);
    await waitFor(() => {
      expect(screen.getByRole("status", { name: "Code" }).textContent).toBe("C");
    });
  });

  it("renames a profile, or cancels", async () => {
    const { store } = await setUp();
    fireEvent.click(within(await row("Small")).getByRole("button", { name: "Rename" }));
    const field = screen.getByRole<HTMLInputElement>("textbox", { name: "New name for “Small”" });
    expect(document.activeElement).toBe(field);
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, "Small".length]);
    fireEvent.change(field, { target: { value: "  " } });
    const editing = field.closest("li");
    if (!(editing instanceof HTMLElement)) throw new Error("No row being renamed.");
    expect(
      within(editing).getByRole<HTMLButtonElement>("button", { name: "Rename" }).disabled,
    ).toBe(true);
    fireEvent.click(within(editing).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("textbox")).toBeNull();
    fireEvent.click(within(await row("Small")).getByRole("button", { name: "Rename" }));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: " Box " } });
    fireEvent.submit(screen.getByRole("textbox"));
    expect(await row("Box")).toBeTruthy();
    expect((await store.list()).map(({ name }) => name)).toEqual(["Large", "Box"]);
    fireEvent.click(within(await row("Large")).getByRole("button", { name: "Rename" }));
    const open = screen.getByRole("textbox", { name: "New name for “Large”" });
    expect(open.closest("li")?.getAttribute("aria-current")).toBe("true");
    fireEvent.change(open, { target: { value: "Chest" } });
    fireEvent.submit(open);
    expect((await row("Chest")).getAttribute("aria-current")).toBe("true");
  });

  it("asks before deleting, and closes once the last is gone", async () => {
    const { store } = await setUp(["Small"]);
    fireEvent.click(within(await row("Small")).getByRole("button", { name: "Delete" }));
    expect(screen.getByText("Delete “Small”? This can’t be undone.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByText(/can’t be undone/)).toBeNull();
    fireEvent.click(within(await row("Small")).getByRole("button", { name: "Delete" }));
    fireEvent.click(within(await row("Small")).getByRole("button", { name: "Delete" }));
    await waitFor(() => {
      expect(dialog().open).toBe(false);
    });
    expect(await store.list()).toEqual([]);
  });

  it("keeps the dialog open after deleting one of several", async () => {
    await setUp();
    fireEvent.click(within(await row("Small")).getByRole("button", { name: "Delete" }));
    fireEvent.click(within(await row("Small")).getByRole("button", { name: "Delete" }));
    await waitFor(() => {
      expect(within(dialog()).getAllByRole("listitem")).toHaveLength(1);
    });
    expect(dialog().open).toBe(true);
  });

  it("says when nothing is saved, offering no export", async () => {
    await setUp([]);
    expect(await within(dialog()).findByText("No profiles are saved yet.")).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Back up all" }).disabled).toBe(
      true,
    );
  });

  it("exports every profile to one file", async () => {
    const saved = downloads();
    await setUp();
    await row("Small");
    fireEvent.click(screen.getByRole("button", { name: "Back up all" }));
    await waitFor(() => {
      expect(saved.map(({ name }) => name)).toEqual(["molding-profiles.json"]);
    });
    const entries = parseCollection((await saved[0]?.blob.text()) ?? "");
    expect(entries.map(({ name }) => name)).toEqual(["Large", "Small"]);
  });

  it("says why it can't export", async () => {
    const saved = downloads();
    const { storage } = await setUp();
    await row("Small");
    storage.items.set("molding-designer-profile:id-1", "{}");
    fireEvent.click(screen.getByRole("button", { name: "Back up all" }));
    expect((await within(dialog()).findByRole("status")).textContent).toMatch(
      /^Could not back up: “Small” can’t be read/,
    );
    storage.refuse("SecurityError");
    fireEvent.click(screen.getByRole("button", { name: "Back up all" }));
    expect((await within(dialog()).findByRole("alert")).textContent).toMatch(/blocks storage/);
    expect(saved).toEqual([]);
  });

  it("imports a file, saying what it added and skipped", async () => {
    await setUp();
    const file = new File(
      [
        serializeCollection([
          {
            name: "Small",
            updated: "2020-01-01T00:00:00.000Z",
            document: describeProfile(small).document,
          },
          {
            name: "New",
            updated: "2020-01-01T00:00:00.000Z",
            document: describeProfile(small).document,
          },
        ]),
      ],
      "backup.json",
    );
    fireEvent.change(within(dialog()).getByLabelText("Open file…"), { target: { files: [file] } });
    expect((await within(dialog()).findByRole("status")).textContent).toBe(
      "Added 1 profile: “New”. Skipped 1 profile already saved: “Small”.",
    );
    expect(await row("New")).toBeTruthy();
  });

  it("rejects a malformed file or one it can't read", async () => {
    const { storage } = await setUp();
    const input = within(dialog()).getByLabelText("Open file…");
    fireEvent.change(input, { target: { files: [new File(["{}"], "bad.json")] } });
    const status = await within(dialog()).findByRole("status");
    await waitFor(() => {
      expect(status.textContent).toBe("That file isn’t a molding profile or backup.");
    });
    expect(status.className).toBe("problem");
    const broken = new File(["x"], "gone.json");
    Object.defineProperty(broken, "text", { value: () => Promise.reject(new Error("gone")) });
    fireEvent.change(input, { target: { files: [broken] } });
    await waitFor(() => {
      expect(within(dialog()).getByRole("status").textContent).toBe("Could not read gone.json.");
    });
    storage.refuse("QuotaExceededError");
    const file = new File([serializeCollection([])], "empty.json");
    fireEvent.change(input, { target: { files: [file] } });
    expect((await within(dialog()).findByRole("alert")).textContent).toMatch(/storage is full/);
  });

  it("closes from Close or a press outside its panel", async () => {
    await setUp();
    fireEvent.click(within(dialog()).getByRole("heading", { name: "My profiles" }));
    expect(dialog().open).toBe(true);
    fireEvent.click(dialog());
    expect(dialog().open).toBe(false);
    act(() => {
      dialog().showModal();
    });
    fireEvent.click(within(dialog()).getByRole("button", { name: "Close" }));
    expect(dialog().open).toBe(false);
  });

  it("lists nothing while storage is blocked", async () => {
    const storage = memoryStorage();
    const store = localProfileStore(storage, fixedClock());
    render(<Harness store={store} opens={memoryStorage()} />);
    const button = await screen.findByRole("button", { name: "My profiles" });
    storage.refuse("SecurityError");
    fireEvent.click(button);
    expect((await within(dialog()).findByRole("alert")).textContent).toMatch(/blocks storage/);
    expect(within(dialog()).queryByRole("list")).toBeNull();
  });

  it("explains where profiles are kept, with no New button", async () => {
    const storage = memoryStorage();
    const store = localProfileStore(storage, fixedClock());
    render(<Harness store={store} opens={memoryStorage()} />);
    fireEvent.click(await screen.findByRole("button", { name: "My profiles" }));
    expect(
      within(dialog()).getByText(
        "Saved in this browser on this device. Changes save as you work. Back up now and then, because clearing your browser data deletes them.",
      ),
    ).toBeTruthy();
    expect(within(dialog()).queryByRole("button", { name: /New/ })).toBeNull();
  });

  it("downloads a profile under a file name from its name", async () => {
    const saved = downloads();
    const { storage } = await setUp(["Blanket chest corners"]);
    storage.items.set(
      "molding-designer-profile:id-1",
      JSON.stringify(describeProfile(small).document),
    );
    fireEvent.click(
      within(await row("Blanket chest corners")).getByRole("button", { name: "Download" }),
    );
    await waitFor(() => {
      expect(saved.map(({ name }) => name)).toEqual(["blanket-chest-corners.json"]);
    });
    expect(await saved[0]?.blob.text()).toBe(textOf(small));
    storage.items.set("molding-designer-profile:id-1", "{}");
    fireEvent.click(
      within(await row("Blanket chest corners")).getByRole("button", { name: "Download" }),
    );
    expect((await within(dialog()).findByRole("status")).textContent).toMatch(
      /^Could not download: “Blanket chest corners” can’t be read/,
    );
    storage.refuse("SecurityError");
    fireEvent.click(
      within(await row("Blanket chest corners")).getByRole("button", { name: "Download" }),
    );
    expect((await within(dialog()).findByRole("alert")).textContent).toMatch(/blocks storage/);
    expect(saved).toHaveLength(1);
  });

  it("opens a single profile file and closes", async () => {
    await setUp();
    const bead: ProfileSides = { els: createElements([{ type: "bead" }]), right: ONE_SIDED };
    const file = new File([textOf(bead)], "lid.json");
    fireEvent.change(within(dialog()).getByLabelText("Open file…"), {
      target: { files: [file] },
    });
    await waitFor(() => {
      expect(dialog().open).toBe(false);
    });
    await waitFor(() => {
      expect(screen.getByRole("status", { name: "Code" }).textContent).toBe("B");
    });
  });
});
