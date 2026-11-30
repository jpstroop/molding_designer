import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { DEFAULT_KIT } from "../../../src/core/cutcheck/kit";
import { KIT_STORAGE_KEY } from "../../../src/core/cutcheck/kit";
import { loadKit } from "../../../src/ui/kit/kitStorage";
import { saveKit } from "../../../src/ui/kit/kitStorage";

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

describe("kit storage", () => {
  it("round-trips a kit", () => {
    const s = memory();
    const kit = { ...DEFAULT_KIT, hr: [4], snipes: "one" as const };
    expect(saveKit(s, kit)).toBe(true);
    expect(s.getItem(KIT_STORAGE_KEY)).toBe(JSON.stringify(kit));
    expect(loadKit(s)).toEqual(kit);
  });

  it("falls back to the default kit when nothing is saved or storage is blocked", () => {
    expect(loadKit(memory())).toBe(DEFAULT_KIT);
    expect(loadKit(blocked)).toBe(DEFAULT_KIT);
    expect(saveKit(blocked, DEFAULT_KIT)).toBe(false);
  });
});
