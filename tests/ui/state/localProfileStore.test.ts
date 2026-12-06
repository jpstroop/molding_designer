import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { StoreError } from "../../../src/ui/state/profileStore";
import { PROFILE_INDEX_KEY } from "../../../src/ui/state/localProfileStore";
import { PROFILE_KEY_PREFIX } from "../../../src/ui/state/localProfileStore";
import { guarded } from "../../../src/ui/state/localProfileStore";
import { localProfileStore } from "../../../src/ui/state/localProfileStore";
import { fixedClock } from "./memoryStorage";
import { memoryStorage } from "./memoryStorage";

function setUp() {
  const storage = memoryStorage();
  return { storage, store: localProfileStore(storage, fixedClock()) };
}

describe("localProfileStore", () => {
  it("lists nothing at first", async () => {
    await expect(setUp().store.list()).resolves.toEqual([]);
  });

  it("saves each profile under its own key, listing the most recently changed first", async () => {
    const { storage, store } = setUp();
    const first = await store.save({ name: "One", text: "1" });
    expect(first).toEqual({ id: "id-1", name: "One", updated: "2026-12-01T10:01:00.000Z" });
    const second = await store.save({ name: "Two", text: "2" });
    expect(storage.items.get(`${PROFILE_KEY_PREFIX}id-1`)).toBe("1");
    expect(storage.items.get(`${PROFILE_KEY_PREFIX}id-2`)).toBe("2");
    expect(await store.list()).toEqual([second, first]);
    const changed = await store.save({ id: "id-1", name: "One", text: "1b" });
    expect(changed.updated).toBe("2026-12-01T10:03:00.000Z");
    expect(await store.list()).toEqual([changed, second]);
    await expect(store.load("id-1")).resolves.toBe("1b");
  });

  it("keeps a time given, sorting by it", async () => {
    const { store } = setUp();
    const old = await store.save({ name: "Old", text: "o", updated: "2020-01-01T00:00:00.000Z" });
    const now = await store.save({ name: "Now", text: "n" });
    expect(old.updated).toBe("2020-01-01T00:00:00.000Z");
    expect(await store.list()).toEqual([now, old]);
  });

  it("renames a profile without changing when it last changed", async () => {
    const { store } = setUp();
    const saved = await store.save({ name: "One", text: "1" });
    await store.rename(saved.id, "Box");
    expect(await store.list()).toEqual([{ ...saved, name: "Box" }]);
    await expect(store.rename("nope", "Box")).rejects.toThrow(/no longer saved/);
  });

  it("deletes a profile and its document", async () => {
    const { storage, store } = setUp();
    const one = await store.save({ name: "One", text: "1" });
    const two = await store.save({ name: "Two", text: "2" });
    await store.remove(one.id);
    expect(await store.list()).toEqual([two]);
    expect(storage.items.has(`${PROFILE_KEY_PREFIX}id-1`)).toBe(false);
    await expect(store.load(one.id)).rejects.toThrow(StoreError);
  });

  it("refuses an index it can't read", async () => {
    const { storage, store } = setUp();
    storage.items.set(PROFILE_INDEX_KEY, "{ nope");
    await expect(store.list()).rejects.toThrow(/can’t be read/);
    storage.items.set(PROFILE_INDEX_KEY, JSON.stringify([{ id: "a", name: "A" }]));
    await expect(store.list()).rejects.toThrow(StoreError);
    storage.items.set(PROFILE_INDEX_KEY, JSON.stringify({}));
    await expect(store.list()).rejects.toThrow(StoreError);
  });

  it("reports storage that is full or blocked", async () => {
    const { storage, store } = setUp();
    storage.refuse("QuotaExceededError");
    await expect(store.save({ name: "One", text: "1" })).rejects.toThrow(/storage is full/);
    storage.refuse("SecurityError");
    await expect(store.list()).rejects.toThrow(/blocks storage/);
  });

  it("gives random ids and the clock's time by default", async () => {
    const store = localProfileStore(memoryStorage());
    const { id, updated } = await store.save({ name: "One", text: "1" });
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(Date.parse(updated)).not.toBeNaN();
  });
});

describe("guarded", () => {
  it("passes results and other errors through", () => {
    expect(guarded(() => 3)).toBe(3);
    expect(() =>
      guarded(() => {
        throw new TypeError("a bug");
      }),
    ).toThrow(TypeError);
  });

  it("names a full storage, including Firefox's name for it", () => {
    expect(() =>
      guarded(() => {
        throw new DOMException("full", "NS_ERROR_DOM_QUOTA_REACHED");
      }),
    ).toThrow(/storage is full/);
  });
});
