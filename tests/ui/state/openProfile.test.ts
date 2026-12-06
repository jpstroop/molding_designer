import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { StoreError } from "../../../src/ui/state/profileStore";
import { OPEN_PROFILE_KEY } from "../../../src/ui/state/openProfile";
import { loadOpenId } from "../../../src/ui/state/openProfile";
import { saveOpenId } from "../../../src/ui/state/openProfile";
import { memoryStorage } from "./memoryStorage";

describe("the open profile's id", () => {
  it("is remembered between visits", () => {
    const storage = memoryStorage();
    expect(loadOpenId(storage)).toBeUndefined();
    saveOpenId(storage, "id-1");
    expect(storage.items.get(OPEN_PROFILE_KEY)).toBe("id-1");
    expect(loadOpenId(storage)).toBe("id-1");
  });

  it("reports blocked storage", () => {
    const storage = memoryStorage();
    storage.refuse("SecurityError");
    expect(() => loadOpenId(storage)).toThrow(StoreError);
    expect(() => {
      saveOpenId(storage, "id-1");
    }).toThrow(StoreError);
  });
});
