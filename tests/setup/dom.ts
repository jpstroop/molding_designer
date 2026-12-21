import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";
import { NOTHING_THERE } from "../support/dragging";

Object.defineProperty(document, "elementFromPoint", NOTHING_THERE);

Object.defineProperty(Element.prototype, "setPointerCapture", {
  value: () => undefined,
  configurable: true,
});

/** jsdom has no modal dialogs; opening and closing set and clear `open`, as browsers do. */
Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
  value(this: HTMLDialogElement) {
    this.open = true;
  },
  configurable: true,
});
Object.defineProperty(HTMLDialogElement.prototype, "close", {
  value(this: HTMLDialogElement) {
    this.open = false;
  },
  configurable: true,
});

/** jsdom lays nothing out, so scrolling an element into view does nothing. */
Object.defineProperty(Element.prototype, "scrollIntoView", {
  value: () => undefined,
  configurable: true,
  writable: true,
});

/**
 * jsdom has no media queries; the system states no color scheme and has a fine pointer, so no
 * query matches, nor ever changes.
 */
Object.defineProperty(window, "matchMedia", {
  value: (
    query: string,
  ): Pick<MediaQueryList, "media" | "matches" | "addEventListener" | "removeEventListener"> => ({
    media: query,
    matches: false,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }),
  configurable: true,
});

/** An in-memory web storage; Node's own globals would otherwise shadow jsdom's. */
class MemoryStorage implements Storage {
  readonly #items = new Map<string, string>();

  get length(): number {
    return this.#items.size;
  }

  clear(): void {
    this.#items.clear();
  }

  getItem(key: string): string | null {
    return this.#items.get(key) ?? null;
  }

  key(index: number): string | null {
    return [...this.#items.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.#items.delete(key);
  }

  setItem(key: string, value: string): void {
    this.#items.set(key, value);
  }
}

const storage = new MemoryStorage();
Object.defineProperty(window, "localStorage", { value: storage, configurable: true });
Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });

const session = new MemoryStorage();
Object.defineProperty(window, "sessionStorage", { value: session, configurable: true });
Object.defineProperty(globalThis, "sessionStorage", { value: session, configurable: true });

/** Saves left waiting when a test's app unmounts finish before storage is cleared for the next. */
afterEach(async () => {
  cleanup();
  await new Promise((resolve) => setTimeout(resolve, 0));
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/");
  document.documentElement.removeAttribute("data-theme");
});
