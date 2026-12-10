import { act } from "@testing-library/react";
import { renderHook } from "@testing-library/react";
import { waitFor } from "@testing-library/react";
import { useMemo } from "react";
import { useState } from "react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createElements } from "../../../src/core/element";
import { serializeCollection } from "../../../src/core/schema/collection";
import { ONE_SIDED } from "../../../src/core/sides";
import type { StatusMessage } from "../../../src/ui/state/designer";
import { SAMPLE } from "../../../src/ui/state/designer";
import type { ProfileSides } from "../../../src/ui/state/profileDocument";
import { describeProfile } from "../../../src/ui/state/profileDocument";
import type { ProfileStore } from "../../../src/ui/state/profileStore";
import { StoreError } from "../../../src/ui/state/profileStore";
import { localProfileStore } from "../../../src/ui/state/localProfileStore";
import { OPEN_PROFILE_KEY } from "../../../src/ui/state/openProfile";
import { useSavedProfiles } from "../../../src/ui/state/savedProfiles";
import { WRONG_FILE } from "../../../src/ui/state/savedProfiles";
import { fixedClock } from "./memoryStorage";
import type { MemoryStorage } from "./memoryStorage";
import { memoryStorage } from "./memoryStorage";
import { COVE } from "./profiles";
import { QOB } from "./profiles";
import { textOf } from "./profiles";

const small = COVE;
const large = QOB;
const other: ProfileSides = { els: createElements([{ type: "bead" }]), right: ONE_SIDED };

function setUp(store?: ProfileStore) {
  const storage = memoryStorage();
  const opens = memoryStorage();
  const used = store ?? localProfileStore(storage, fixedClock());
  return { storage, opens, store: used };
}

function harness(store: ProfileStore, opens: MemoryStorage) {
  const reports: Array<StatusMessage> = [];
  const hook = renderHook(() => {
    const [profile, setProfile] = useState<ProfileSides>(SAMPLE);
    const described = useMemo(() => describeProfile(profile), [profile]);
    const saved = useSavedProfiles({
      store,
      storage: opens,
      json: described.json,
      defaultName: described.defaultName,
      show: setProfile,
      report: (message) => reports.push(message),
    });
    return { saved, profile, setProfile };
  });
  return { ...hook, reports };
}

async function ready(store: ProfileStore, opens: MemoryStorage) {
  const made = harness(store, opens);
  await waitFor(() => {
    expect(made.result.current.saved.ready).toBe(true);
  });
  return made;
}

function flush(): void {
  act(() => {
    window.dispatchEvent(new Event("pagehide"));
  });
}

describe("useSavedProfiles", () => {
  it("shows the sample when nothing is saved, saving it once it changes", async () => {
    const { store, opens } = setUp();
    const { result, reports } = await ready(store, opens);
    expect(result.current.saved.openId).toBeUndefined();
    expect(result.current.profile).toBe(SAMPLE);
    flush();
    expect(await store.list()).toEqual([]);
    act(() => {
      result.current.setProfile(small);
    });
    flush();
    await waitFor(() => {
      expect(result.current.saved.openId).toBe("id-1");
    });
    expect(opens.items.get(OPEN_PROFILE_KEY)).toBe("id-1");
    expect((await store.list()).map(({ name }) => name)).toEqual([
      describeProfile(small).defaultName,
    ]);
    expect(reports.at(-1)).toEqual({
      text: `Saved as “${describeProfile(small).defaultName}”. Click the name to rename it.`,
      error: false,
    });
  });

  it("opens the profile last open, or else the most recently changed", async () => {
    const { store, opens } = setUp();
    const one = await store.save({ name: "Small", text: textOf(small) });
    await store.save({ name: "Large", text: textOf(large) });
    opens.items.set(OPEN_PROFILE_KEY, one.id);
    const first = await ready(store, opens);
    expect(first.result.current.profile).toEqual(small);
    expect(first.result.current.saved.openId).toBe(one.id);
    first.unmount();
    opens.items.set(OPEN_PROFILE_KEY, "gone");
    const second = await ready(store, opens);
    expect(second.result.current.profile).toEqual(large);
  });

  it("reports a saved profile it can't read and shows the sample", async () => {
    const { store, opens } = setUp();
    await store.save({ name: "Bad", text: "{}" });
    const { result, reports } = await ready(store, opens);
    expect(reports[0]?.text).toMatch(
      /^Could not open “Bad”: "format" should be "molding-profile"\.$/,
    );
    expect(reports[0]?.error).toBe(true);
    expect(result.current.profile).toBe(SAMPLE);
  });

  it("shows storage it can't use as a problem", async () => {
    const { storage, store, opens } = setUp();
    storage.refuse("SecurityError");
    const { result } = await ready(store, opens);
    expect(result.current.saved.problem).toMatch(/blocks storage/);
  });

  it("creates a profile and opens it, or shows it unsaved when storage is full", async () => {
    const { storage, store, opens } = setUp();
    const { result } = await ready(store, opens);
    await act(() => result.current.saved.create(small, "Small"));
    expect(result.current.profile).toEqual(small);
    expect(result.current.saved.openId).toBe("id-1");
    storage.refuse("QuotaExceededError");
    await act(() => result.current.saved.create(large, "Large"));
    expect(result.current.profile).toEqual(large);
    expect(result.current.saved.openId).toBeUndefined();
    expect(result.current.saved.problem).toMatch(/storage is full/);
    storage.refuse(undefined);
    await act(() => result.current.saved.create(small, "Again"));
    expect(result.current.saved.problem).toBeUndefined();
  });

  it("shows a problem remembering the open profile", async () => {
    const { store, opens } = setUp();
    const { result } = await ready(store, opens);
    opens.refuse("SecurityError");
    await act(() => result.current.saved.create(small, "Small"));
    expect(result.current.saved.problem).toMatch(/blocks storage/);
    act(() => {
      result.current.setProfile(large);
    });
    flush();
    await waitFor(() => {
      expect(result.current.saved.problem).toBeUndefined();
    });
  });

  it("remembers a sample saved for the first time, or shows why it can't", async () => {
    const { store, opens } = setUp();
    const { result } = await ready(store, opens);
    opens.refuse("SecurityError");
    act(() => {
      result.current.setProfile(small);
    });
    flush();
    await waitFor(() => {
      expect(result.current.saved.openId).toBe("id-1");
    });
    expect(result.current.saved.problem).toMatch(/blocks storage/);
  });

  it("opens a profile file as a new saved profile named after the file", async () => {
    const { store, opens } = setUp();
    const { result, reports } = await ready(store, opens);
    const text = textOf(small);
    expect(await act(() => result.current.saved.openFile(text, "box.JSON"))).toEqual({
      opened: true,
      message: undefined,
    });
    expect(reports.at(-1)).toEqual({ text: "Opened box.JSON.", error: false });
    expect(result.current.profile).toEqual(small);
    await act(() => result.current.saved.openFile(textOf(large), "box.json"));
    expect(result.current.saved.name).toBe("box (2)");
    await act(() => result.current.saved.openFile(text, "box.json"));
    expect(result.current.saved.name).toBe("box");
    expect((await store.list()).map(({ name }) => name).sort()).toEqual(["box", "box (2)"]);
  });

  it("says why it can't open a file", async () => {
    const { storage, store, opens } = setUp();
    const { result } = await ready(store, opens);
    const bad = await act(() =>
      result.current.saved.openFile('{"format":"molding-profile","version":2}', "bad.json"),
    );
    expect(bad.opened).toBe(false);
    expect(bad.message?.error).toBe(true);
    expect(bad.message?.text).toMatch(
      /^Could not open bad\.json: This profile file is version 2; only version 3 can be opened\.$/,
    );
    const wrong = await act(() => result.current.saved.openFile("{}", "other.json"));
    expect(wrong.message).toEqual({ text: WRONG_FILE, error: true });
    expect(WRONG_FILE).toBe("That file isn’t a molding profile or backup.");
    const broken = await act(() =>
      result.current.saved.openFile('{"format":"molding-profiles","version":1}', "b.json"),
    );
    expect(broken.message?.text).toMatch(/^Could not open b\.json: "profiles" should be a list\.$/);
    storage.refuse("SecurityError");
    const refused = await act(() =>
      result.current.saved.openFile(serializeCollection([]), "backup.json"),
    );
    expect(refused).toEqual({ opened: false, message: undefined });
    expect(result.current.saved.problem).toMatch(/blocks storage/);
  });

  it("imports a backup, opening the newest profile when none is open", async () => {
    const { store, opens } = setUp();
    const { result } = await ready(store, opens);
    const backup = serializeCollection([
      {
        name: "Old",
        updated: "2020-01-01T00:00:00.000Z",
        document: describeProfile(small).document,
      },
      {
        name: "New",
        updated: "2021-01-01T00:00:00.000Z",
        document: describeProfile(large).document,
      },
    ]);
    const outcome = await act(() => result.current.saved.openFile(backup, "backup.json"));
    expect(outcome).toEqual({
      opened: false,
      message: { text: "Added 2 profiles: “Old” and “New”.", error: false },
    });
    expect(result.current.saved.name).toBe("New");
    expect(result.current.profile).toEqual(large);
    await act(() => result.current.saved.openFile(backup, "backup.json"));
    expect(result.current.saved.name).toBe("New");
  });

  it("numbers names already taken when creating or renaming", async () => {
    const { store, opens } = setUp();
    const { result } = await ready(store, opens);
    await act(() => result.current.saved.create(small, "Box"));
    await act(() => result.current.saved.create(large, "Box"));
    expect(result.current.saved.name).toBe("Box (2)");
    const id = result.current.saved.openId ?? "";
    await act(() => result.current.saved.rename(id, "Box"));
    expect(result.current.saved.name).toBe("Box (2)");
    await act(() => result.current.saved.renameOpen("Chest"));
    expect(result.current.saved.name).toBe("Chest");
    await act(() => result.current.saved.remove(id));
    await act(() => result.current.saved.remove(result.current.saved.openId ?? ""));
    expect(result.current.saved.openId).toBeUndefined();
    await act(() => result.current.saved.renameOpen("Lid"));
    expect(await store.list()).toEqual([]);
  });

  it("opens, renames and deletes saved profiles", async () => {
    const { store, opens } = setUp();
    const one = await store.save({ name: "Small", text: textOf(small) });
    const two = await store.save({ name: "Large", text: textOf(large) });
    const { result } = await ready(store, opens);
    expect(result.current.saved.openId).toBe(two.id);
    await act(() => result.current.saved.open(one));
    expect(result.current.profile).toEqual(small);
    await act(() => result.current.saved.rename(one.id, "Box"));
    act(() => {
      result.current.setProfile(other);
    });
    flush();
    await waitFor(async () => {
      expect((await store.list())[0]?.name).toBe("Box");
    });
    await act(() => result.current.saved.remove(two.id));
    expect(result.current.saved.openId).toBe(one.id);
    await act(() => result.current.saved.remove(one.id));
    expect(result.current.profile).toBe(SAMPLE);
    expect(result.current.saved.openId).toBeUndefined();
  });

  it("opens the most recent profile left when the open one is deleted", async () => {
    const { store, opens } = setUp();
    await store.save({ name: "Small", text: textOf(small) });
    const two = await store.save({ name: "Large", text: textOf(large) });
    const { result } = await ready(store, opens);
    await act(() => result.current.saved.remove(two.id));
    expect(result.current.profile).toEqual(small);
  });

  it("runs other work on the store, letting any other error through", async () => {
    const { store, opens } = setUp();
    const { result } = await ready(store, opens);
    await expect(
      result.current.saved.run(() => Promise.reject(new StoreError("nope")), false),
    ).resolves.toBeUndefined();
    await waitFor(() => {
      expect(result.current.saved.problem).toBe("nope");
    });
    await expect(
      result.current.saved.run(() => Promise.reject(new TypeError("a bug")), false),
    ).rejects.toThrow(/a bug/);
  });

  it("saves a waiting change when it goes away", async () => {
    const { store, opens } = setUp();
    const { result, unmount } = await ready(store, opens);
    act(() => {
      result.current.setProfile(small);
    });
    unmount();
    await waitFor(async () => {
      expect(await store.list()).toHaveLength(1);
    });
  });

  it("names the open profile and says whether its latest change is saved", async () => {
    const { store, opens } = setUp();
    const one = await store.save({ name: "Small", text: textOf(small) });
    const two = await store.save({ name: "Large", text: textOf(large) });
    const { result } = await ready(store, opens);
    expect(result.current.saved.name).toBe("Large");
    expect(result.current.saved.saving).toBe("saved");
    await act(() => result.current.saved.rename(one.id, "Box"));
    expect(result.current.saved.name).toBe("Large");
    await act(() => result.current.saved.rename(two.id, "Chest"));
    expect(result.current.saved.name).toBe("Chest");
    act(() => {
      result.current.setProfile(other);
    });
    expect(result.current.saved.saving).toBe("saving");
    flush();
    await waitFor(() => {
      expect(result.current.saved.saving).toBe("saved");
    });
    await act(() => result.current.saved.remove(two.id));
    expect(result.current.saved.name).toBe("Box");
    await act(() => result.current.saved.remove(one.id));
    expect(result.current.saved.name).toBeUndefined();
  });

  it("saves what is open to the open profile and as a new one, then changes only the new one", async () => {
    const { store, opens } = setUp();
    const one = await store.save({ name: "Box", text: textOf(small) });
    const { result, reports } = await ready(store, opens);
    act(() => {
      result.current.setProfile(other);
    });
    await act(async () => {
      await expect(result.current.saved.saveAsNew()).resolves.toBe(true);
    });
    expect(result.current.saved.name).toBe("Box (2)");
    const copy = result.current.saved.openId ?? "";
    expect(copy).not.toBe(one.id);
    expect(opens.getItem(OPEN_PROFILE_KEY)).toBe(copy);
    expect(reports).toEqual([]);
    await expect(store.load(one.id)).resolves.toBe(textOf(other));
    await expect(store.load(copy)).resolves.toBe(textOf(other));
    act(() => {
      result.current.setProfile(large);
    });
    flush();
    await waitFor(async () => {
      await expect(store.load(copy)).resolves.toBe(textOf(large));
    });
    await expect(store.load(one.id)).resolves.toBe(textOf(other));
  });

  it("saves the sample as new under the name it is first saved under", async () => {
    const { store, opens } = setUp();
    const { result } = await ready(store, opens);
    await act(async () => {
      await expect(result.current.saved.saveAsNew()).resolves.toBe(true);
    });
    expect(result.current.saved.name).toBe(describeProfile(SAMPLE).defaultName);
    expect(result.current.profile).toBe(SAMPLE);
  });

  it("names a sample once it is first saved", async () => {
    const { store, opens } = setUp();
    const { result } = await ready(store, opens);
    expect(result.current.saved.name).toBeUndefined();
    act(() => {
      result.current.setProfile(small);
    });
    flush();
    await waitFor(() => {
      expect(result.current.saved.name).toBe(describeProfile(small).defaultName);
    });
  });
});
