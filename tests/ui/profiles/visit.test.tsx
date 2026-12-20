import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { browserPreferences } from "dtaw-common";
import { localStorageArea } from "dtaw-common";
import { PROFILE_APP } from "../../../src/ui/profiles/profileApp";
import { VISIT_KEY } from "../../../src/ui/profiles/visit";
import { VISIT_UNDER_WAY } from "../../../src/ui/profiles/visit";
import { markVisit } from "../../../src/ui/profiles/visit";
import { visitStart } from "../../../src/ui/profiles/visit";

afterEach(() => {
  vi.restoreAllMocks();
});

const refused = new DOMException("The operation is insecure.", "SecurityError");

function remember(id: string): void {
  browserPreferences(localStorageArea, PROFILE_APP).setOpenId(id);
}

describe("visitStart", () => {
  it("makes a load with no visit under way the first, remembering no open profile", () => {
    remember("cove");
    const { first, preferences } = visitStart();
    expect(first).toBe(true);
    expect(preferences.openId()).toBeUndefined();
  });

  it("keeps the rest of the browser's preferences on a first load", () => {
    const { preferences } = visitStart();
    preferences.setAutosave(true);
    preferences.setOpenId("cove");
    expect(preferences.autosave()).toBe(true);
    expect(browserPreferences(localStorageArea, PROFILE_APP).openId()).toBe("cove");
  });

  it("reopens the profile open before on a later load of the visit", () => {
    remember("cove");
    markVisit();
    const { first, preferences } = visitStart();
    expect(first).toBe(false);
    expect(preferences.openId()).toBe("cove");
  });

  it("makes a load the first when the visit's mark isn't one it wrote", () => {
    window.sessionStorage.setItem(VISIT_KEY, "something else");
    expect(visitStart().first).toBe(true);
  });

  it("makes every load the first when session storage is blocked", () => {
    markVisit();
    vi.spyOn(window.sessionStorage, "getItem").mockImplementation(() => {
      throw refused;
    });
    expect(visitStart().first).toBe(true);
  });

  it("lets through an error that isn't storage refusing", () => {
    vi.spyOn(window.sessionStorage, "getItem").mockImplementation(() => {
      throw new TypeError("broken");
    });
    expect(() => visitStart()).toThrow(/broken/);
  });
});

describe("markVisit", () => {
  it("marks the visit as under way in session storage, not local storage", () => {
    markVisit();
    expect(window.sessionStorage.getItem(VISIT_KEY)).toBe(VISIT_UNDER_WAY);
    expect(window.localStorage.getItem(VISIT_KEY)).toBeNull();
  });

  it("leaves the visit unmarked when session storage is blocked", () => {
    vi.spyOn(window.sessionStorage, "setItem").mockImplementation(() => {
      throw refused;
    });
    markVisit();
    vi.restoreAllMocks();
    expect(window.sessionStorage.getItem(VISIT_KEY)).toBeNull();
  });
});
