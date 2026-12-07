import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { parseCollection } from "../../../src/core/schema/collection";
import { serializeCollection } from "../../../src/core/schema/collection";
import { DocumentError } from "../../../src/core/schema/fields";
import { COLLECTION_FILE_NAME } from "../../../src/ui/state/profileCollection";
import { exportProfile } from "../../../src/ui/state/profileCollection";
import { exportProfiles } from "../../../src/ui/state/profileCollection";
import { findSaved } from "../../../src/ui/state/profileCollection";
import { importProfiles } from "../../../src/ui/state/profileCollection";
import { importMessage } from "../../../src/ui/state/profileCollection";
import { describeProfile } from "../../../src/ui/state/profileDocument";
import { profileSides } from "../../../src/ui/state/profileDocument";
import { localProfileStore } from "../../../src/ui/state/localProfileStore";
import { fixedClock } from "./memoryStorage";
import { memoryStorage } from "./memoryStorage";
import { COVE } from "./profiles";
import { QOB } from "./profiles";
import { textOf } from "./profiles";

const small = describeProfile(COVE).document;
const large = describeProfile(QOB).document;

function emptyStore() {
  return localProfileStore(memoryStorage(), fixedClock());
}

describe("exportProfile", () => {
  it("writes a saved profile afresh, naming its schema", async () => {
    const store = emptyStore();
    const listing = await store.save({ name: "Small", text: JSON.stringify(small) });
    const text = await exportProfile(store, listing);
    expect(text).toBe(textOf(COVE));
    expect(text.startsWith('{\n  "$schema": ')).toBe(true);
  });

  it("names a saved profile it can't read", async () => {
    const store = emptyStore();
    const listing = await store.save({ name: "Bad", text: "{}" });
    await expect(exportProfile(store, listing)).rejects.toThrow(
      /^“Bad” can’t be read: "format" should be "molding-profile"\./,
    );
  });
});

describe("exportProfiles", () => {
  it("writes every saved profile to one file, the most recently changed first", async () => {
    const store = emptyStore();
    const one = await store.save({ name: "Small", text: textOf(COVE) });
    const two = await store.save({ name: "Large", text: textOf(QOB) });
    const entries = parseCollection(await exportProfiles(store));
    expect(
      entries.map(({ name, updated, profile }) => [name, updated, profileSides(profile)]),
    ).toEqual([
      ["Large", two.updated, QOB],
      ["Small", one.updated, COVE],
    ]);
    expect(COLLECTION_FILE_NAME).toBe("molding-profiles.json");
  });

  it("names a saved profile it can't read", async () => {
    const store = emptyStore();
    await store.save({ name: "Bad", text: "{}" });
    await expect(exportProfiles(store)).rejects.toThrow(/^“Bad” can’t be read: "format" should/);
    await expect(exportProfiles(store)).rejects.toThrow(DocumentError);
  });
});

describe("importProfiles", () => {
  it("adds profiles, keeping their times, and skips ones already saved", async () => {
    const store = emptyStore();
    await store.save({ name: "Small", text: textOf(COVE) });
    const file = serializeCollection([
      { name: "Small", updated: "2020-01-01T00:00:00.000Z", document: small },
      { name: "Small", updated: "2020-01-01T00:00:00.000Z", document: large },
      { name: "Other", updated: "2020-01-02T00:00:00.000Z", document: small },
      { name: "Other", updated: "2020-01-02T00:00:00.000Z", document: small },
    ]);
    expect(await importProfiles(store, file)).toEqual({
      added: ["Small (2)", "Other"],
      skipped: ["Small", "Other"],
    });
    const names = (await store.list()).map(({ name, updated }) => `${name} ${updated}`);
    expect(names).toEqual([
      "Small 2026-12-01T10:01:00.000Z",
      "Other 2020-01-02T00:00:00.000Z",
      "Small (2) 2020-01-01T00:00:00.000Z",
    ]);
    expect(await importProfiles(store, file)).toEqual({
      added: ["Small (3)"],
      skipped: ["Small", "Other", "Other"],
    });
  });

  it("adds nothing from a malformed file", async () => {
    const store = emptyStore();
    await expect(importProfiles(store, "{}")).rejects.toThrow(/^"format" should be/);
    expect(await store.list()).toEqual([]);
  });
});

describe("findSaved", () => {
  it("finds the profile saved with this name and document", async () => {
    const store = emptyStore();
    const text = textOf(COVE);
    const saved = await store.save({ name: "Small", text });
    expect(await findSaved(store, "Small", text)).toEqual({ ...saved, text });
    expect(await findSaved(store, "Other", text)).toBeUndefined();
    expect(await findSaved(store, "Small", textOf(QOB))).toBeUndefined();
  });
});

describe("importMessage", () => {
  it("says what was added and what was skipped", () => {
    expect(importMessage({ added: [], skipped: [] })).toBe("The file holds no profiles.");
    expect(importMessage({ added: ["A"], skipped: [] })).toBe("Added 1 profile: “A”.");
    expect(importMessage({ added: ["A", "B", "C"], skipped: ["D", "E"] })).toBe(
      "Added 3 profiles: “A”, “B”, and “C”. Skipped 2 profiles already saved: “D” and “E”.",
    );
    expect(importMessage({ added: [], skipped: ["D"] })).toBe(
      "No profiles added. Skipped 1 profile already saved: “D”.",
    );
  });

  it("only counts more than three", () => {
    expect(importMessage({ added: ["A", "B", "C", "D"], skipped: ["E", "F", "G", "H"] })).toBe(
      "Added 4 profiles. Skipped 4 already saved.",
    );
  });
});
