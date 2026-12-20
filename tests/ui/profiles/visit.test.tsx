import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { browserPreferences } from "dtaw-common";
import { localStorageArea } from "dtaw-common";
import { PROFILE_APP } from "../../../src/ui/profiles/profileApp";
import { OPEN_KEY } from "../../../src/ui/profiles/visit";
import { VISIT_KEY } from "../../../src/ui/profiles/visit";
import { VISIT_UNDER_WAY } from "../../../src/ui/profiles/visit";
import { markVisit } from "../../../src/ui/profiles/visit";
import { visitStart } from "../../../src/ui/profiles/visit";

afterEach(() => {
  vi.restoreAllMocks();
});

const refused = new DOMException("The operation is insecure.", "SecurityError");

function remember(id: string): void {
  visitStart().preferences.setOpenId(id);
}

function tabSession(): ReadonlyArray<readonly [string, string]> {
  return [OPEN_KEY, VISIT_KEY].flatMap((key) => {
    const value = window.sessionStorage.getItem(key);
    return value === null ? [] : [[key, value] as const];
  });
}

function switchTo(session: ReadonlyArray<readonly [string, string]>): void {
  window.sessionStorage.clear();
  for (const [key, value] of session) window.sessionStorage.setItem(key, value);
}

describe("visitStart", () => {
  it("makes a load with no visit under way the first, remembering no open profile", () => {
    remember("cove");
    const { first, preferences } = visitStart();
    expect(first).toBe(true);
    expect(preferences.openId()).toBeUndefined();
  });

  it("keeps autosave in local storage and the open profile in this tab's session storage", () => {
    const { preferences } = visitStart();
    preferences.setAutosave(true);
    preferences.setOpenId("cove");
    expect(preferences.autosave()).toBe(true);
    expect(browserPreferences(localStorageArea, PROFILE_APP).autosave()).toBe(true);
    expect(window.sessionStorage.getItem(OPEN_KEY)).toBe("cove");
    expect(browserPreferences(localStorageArea, PROFILE_APP).openId()).toBeUndefined();
  });

  it("forgets this tab's open profile", () => {
    remember("cove");
    visitStart().preferences.setOpenId(undefined);
    expect(window.sessionStorage.getItem(OPEN_KEY)).toBeNull();
  });

  it("leaves another tab's remembered profile alone when a new visit starts", () => {
    markVisit();
    remember("cove");
    const first = tabSession();
    switchTo([]);
    const other = visitStart();
    expect(other.first).toBe(true);
    other.preferences.setOpenId(undefined);
    other.preferences.setOpenId("astragal");
    switchTo(first);
    expect(visitStart().preferences.openId()).toBe("cove");
  });

  it("remembers no open profile when session storage is blocked", () => {
    markVisit();
    remember("cove");
    const { preferences } = visitStart();
    vi.spyOn(window.sessionStorage, "getItem").mockImplementation(() => {
      throw refused;
    });
    vi.spyOn(window.sessionStorage, "setItem").mockImplementation(() => {
      throw refused;
    });
    expect(preferences.openId()).toBeUndefined();
    expect(() => {
      preferences.setOpenId("astragal");
    }).not.toThrow();
  });

  it("lets through an error remembering the open profile that isn't storage refusing", () => {
    const { preferences } = visitStart();
    vi.spyOn(window.sessionStorage, "setItem").mockImplementation(() => {
      throw new TypeError("broken");
    });
    expect(() => {
      preferences.setOpenId("cove");
    }).toThrow(/broken/);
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
