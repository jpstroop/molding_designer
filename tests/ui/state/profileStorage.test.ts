import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { analyze } from "../../../src/core/analysis";
import { DEFAULT_KIT } from "../../../src/core/cutcheck/kit";
import { createElements } from "../../../src/core/element";
import { DEFAULT_NAMING_OPTIONS } from "../../../src/core/naming/whelan";
import { exportDocument } from "../../../src/core/schema/v2";
import { serializeDocument } from "../../../src/core/schema/v2";
import { PROFILE_STORAGE_KEY } from "../../../src/ui/state/profileStorage";
import { loadProfile } from "../../../src/ui/state/profileStorage";
import { saveProfile } from "../../../src/ui/state/profileStorage";

function memory(): Pick<Storage, "getItem" | "setItem"> {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
  };
}

const blocked: Pick<Storage, "getItem" | "setItem"> = {
  getItem: () => {
    throw new Error("blocked");
  },
  setItem: () => {
    throw new Error("blocked");
  },
};

describe("profile storage", () => {
  it("round-trips a profile and its options", () => {
    const els = createElements([{ type: "quirk" }, { type: "ogee", w: 0.75 }]);
    const opts = { ...DEFAULT_NAMING_OPTIONS, edge: true };
    const text = serializeDocument(exportDocument(els, opts, analyze(els, opts, DEFAULT_KIT)));
    const s = memory();
    expect(saveProfile(s, text)).toBe(true);
    expect(s.getItem(PROFILE_STORAGE_KEY)).toBe(text);
    expect(loadProfile(s)).toEqual({ els, opts });
  });

  it("gives nothing when no profile is saved, storage is blocked or the document is bad", () => {
    expect(loadProfile(memory())).toBeUndefined();
    expect(loadProfile(blocked)).toBeUndefined();
    expect(saveProfile(blocked, "{}")).toBe(false);
    const s = memory();
    s.setItem(PROFILE_STORAGE_KEY, "{ not json");
    expect(loadProfile(s)).toBeUndefined();
  });
});
