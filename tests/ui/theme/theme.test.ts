import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { loadTheme } from "../../../src/ui/theme/theme";
import { saveTheme } from "../../../src/ui/theme/theme";
import { THEME_STORAGE_KEY } from "../../../src/ui/theme/theme";

function refusing(err: Error): Pick<Storage, "getItem" | "setItem"> {
  return {
    getItem: (): string | null => {
      throw err;
    },
    setItem: (): void => {
      throw err;
    },
  };
}

const blocked = refusing(new DOMException("The operation is insecure.", "SecurityError"));
const full = refusing(new DOMException("The quota has been exceeded.", "QuotaExceededError"));

describe("theme storage", () => {
  it("defaults to dark and reads a saved light theme", () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string): string | null => store.get(k) ?? null,
      setItem: (k: string, v: string): void => {
        store.set(k, v);
      },
    };
    expect(loadTheme(storage)).toBe("dark");
    saveTheme(storage, "light");
    expect(store.get(THEME_STORAGE_KEY)).toBe("light");
    expect(loadTheme(storage)).toBe("light");
    store.set(THEME_STORAGE_KEY, "purple");
    expect(loadTheme(storage)).toBe("dark");
  });

  it("falls back to dark, and leaves the theme unsaved, when storage is blocked", () => {
    expect(loadTheme(blocked)).toBe("dark");
    expect(() => {
      saveTheme(blocked, "light");
    }).not.toThrow();
  });

  it("leaves the theme unsaved when storage is full", () => {
    expect(() => {
      saveTheme(full, "light");
    }).not.toThrow();
  });

  it("rethrows anything storage doesn't refuse with", () => {
    const broken = refusing(new TypeError("not storage"));
    expect(() => loadTheme(broken)).toThrow(/not storage/);
    expect(() => {
      saveTheme(broken, "light");
    }).toThrow(/not storage/);
  });
});
