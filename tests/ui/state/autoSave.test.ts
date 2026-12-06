import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { autoSave } from "../../../src/ui/state/autoSave";
import { SAVE_PAUSE_MS } from "../../../src/ui/state/autoSave";
import type { ProfileStore } from "../../../src/ui/state/profileStore";
import type { SaveStatus } from "../../../src/ui/state/autoSave";
import type { ProfileListing } from "../../../src/ui/state/profileStore";
import type { StoreError } from "../../../src/ui/state/profileStore";
import { localProfileStore } from "../../../src/ui/state/localProfileStore";
import { fixedClock } from "./memoryStorage";
import { memoryStorage } from "./memoryStorage";

const NAME = "FRF";

function setUp() {
  const storage = memoryStorage();
  const store = localProfileStore(storage, fixedClock());
  const created: Array<ProfileListing> = [];
  const settled: Array<StoreError | undefined> = [];
  const statuses: Array<SaveStatus> = [];
  const saver = autoSave(store, {
    created: (summary) => created.push(summary),
    settled: (problem) => settled.push(problem),
    status: (status) => statuses.push(status),
  });
  return { storage, store, saver, created, settled, statuses };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("autoSave", () => {
  it("saves a new profile once changes pause, under its default name as it is then", async () => {
    const { store, saver, created, settled } = setUp();
    saver.follow(undefined, "", "start");
    saver.change("start", NAME);
    saver.change("a", "Earlier");
    saver.change("b", NAME);
    await vi.advanceTimersByTimeAsync(SAVE_PAUSE_MS - 1);
    expect(await store.list()).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    const list = await store.list();
    expect(list.map(({ name }) => name)).toEqual([NAME]);
    expect(created).toEqual(list);
    expect(settled).toEqual([undefined]);
    await expect(store.load("id-1")).resolves.toBe("b");
    saver.change("c", NAME);
    await saver.flush();
    expect(created).toHaveLength(1);
    expect(await store.list()).toHaveLength(1);
    await expect(store.load("id-1")).resolves.toBe("c");
  });

  it("numbers a new profile's name when another profile has it", async () => {
    const { store, saver, created } = setUp();
    await store.save({ name: NAME, text: "x" });
    saver.follow(undefined, "", "start");
    saver.change("a", NAME);
    await saver.flush();
    expect(created.map(({ name }) => name)).toEqual([`${NAME} (2)`]);
  });

  it("drops a change that goes back to what was saved", async () => {
    const { store, saver, statuses } = setUp();
    saver.follow("x", "X", "saved");
    saver.change("saved", NAME);
    expect(statuses).toEqual([]);
    saver.change("edit", NAME);
    saver.change("edit 2", NAME);
    saver.change("saved", NAME);
    await saver.flush();
    expect(await store.list()).toEqual([]);
    expect(statuses).toEqual(["saving", "saved"]);
  });

  it("says a change is saving until every write is done", async () => {
    const { saver, statuses } = setUp();
    saver.follow(undefined, "", "start");
    saver.change("a", NAME);
    expect(statuses).toEqual(["saving"]);
    const first = saver.flush();
    saver.change("b", NAME);
    await first;
    expect(statuses).toEqual(["saving", "saving"]);
    await saver.flush();
    expect(statuses).toEqual(["saving", "saving", "saved"]);
  });

  it("saves the profile open before when another opens, and follows renames", async () => {
    const { store, saver, created } = setUp();
    const first = await store.save({ name: "First", text: "1" });
    saver.follow(first.id, "First", "1");
    saver.change("1b", NAME);
    saver.rename("other", "Nope");
    saver.rename(first.id, "Renamed");
    saver.follow(undefined, "", "2");
    saver.change("2b", NAME);
    saver.follow("z", "Z", "3");
    await saver.flush();
    await expect(store.load(first.id)).resolves.toBe("1b");
    const list = await store.list();
    expect(list.map(({ name }) => name).sort()).toEqual([NAME, "Renamed"].sort());
    expect(created).toEqual([]);
  });

  it("reports a save that fails and saves again on the next change", async () => {
    const { storage, store, saver, settled, statuses } = setUp();
    saver.follow(undefined, "", "start");
    storage.refuse("QuotaExceededError");
    saver.change("a", NAME);
    await saver.flush();
    expect(statuses).toEqual(["saving", "failed"]);
    expect(settled.map((problem) => problem?.message)).toEqual([
      expect.stringMatching(/storage is full/),
    ]);
    storage.refuse(undefined);
    saver.change("b", NAME);
    await saver.flush();
    expect(settled.at(-1)).toBeUndefined();
    expect(await store.list()).toHaveLength(1);
  });

  it("lets any other error through", async () => {
    const store: ProfileStore = {
      ...localProfileStore(memoryStorage()),
      save: () => Promise.reject(new TypeError("a bug")),
    };
    const saver = autoSave(store, { created: vi.fn(), settled: vi.fn(), status: vi.fn() });
    saver.change("a", NAME);
    await expect(saver.flush()).rejects.toThrow(/a bug/);
  });
});
