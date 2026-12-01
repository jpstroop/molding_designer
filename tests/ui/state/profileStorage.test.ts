import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { analyze } from "../../../src/core/analysis";
import { codeVariants } from "../../../src/core/naming/codes";
import { createElements } from "../../../src/core/element";
import { ONE_SIDED } from "../../../src/core/sides";
import { DEFAULT_NAMING_OPTIONS } from "../../../src/core/naming/whelan";
import { exportDocument } from "../../../src/core/schema/document";
import { serializeDocument } from "../../../src/core/schema/document";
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
  it("round-trips a profile", () => {
    const els = createElements([{ type: "quirk" }, { type: "ogee", w: 0.75 }]);
    const opts = DEFAULT_NAMING_OPTIONS;
    const a = analyze(els, opts);
    const text = serializeDocument(
      exportDocument(els, ONE_SIDED, a.naming.name, codeVariants(els, opts, a)),
    );
    const s = memory();
    expect(saveProfile(s, text)).toBe(true);
    expect(s.getItem(PROFILE_STORAGE_KEY)).toBe(text);
    expect(loadProfile(s)).toEqual({ els, right: ONE_SIDED });
  });

  it("keeps the right side, numbering its ids after the left side's", () => {
    const s = memory();
    s.setItem(
      PROFILE_STORAGE_KEY,
      JSON.stringify({
        version: 3,
        elements: [{ type: "fillet" }],
        right: { mirror: true, center: { type: "flute" }, elements: [{ type: "cove" }] },
      }),
    );
    const saved = loadProfile(s);
    expect(saved?.right.mirror).toBe(true);
    expect(saved?.right.center.type).toBe("flute");
    expect(saved?.right.elements.map((e) => e.id)).toEqual([2]);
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
