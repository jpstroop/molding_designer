import type { ProfileStorage } from "../../../src/ui/state/localProfileStore";

/** An in-memory stand-in for the browser's storage, with a way to make it refuse. */
export interface MemoryStorage extends ProfileStorage {
  readonly items: Map<string, string>;
  /** Makes every later call throw this browser error, or work again when undefined. */
  refuse: (name: string | undefined) => void;
}

/** A fresh in-memory storage. */
export function memoryStorage(): MemoryStorage {
  const items = new Map<string, string>();
  let refusal: string | undefined;
  const check = (): void => {
    if (refusal !== undefined) throw new DOMException("refused", refusal);
  };
  return {
    items,
    refuse: (name) => {
      refusal = name;
    },
    getItem: (key) => {
      check();
      return items.get(key) ?? null;
    },
    setItem: (key, value) => {
      check();
      items.set(key, value);
    },
    removeItem: (key) => {
      check();
      items.delete(key);
    },
  };
}

/** Ids `id-1`, `id-2`, … and times a minute apart, for a store whose results can be checked. */
export function fixedClock(): { readonly newId: () => string; readonly now: () => string } {
  let ids = 0;
  let minutes = 0;
  return {
    newId: () => {
      ids += 1;
      return `id-${ids}`;
    },
    now: () => {
      minutes += 1;
      return new Date(Date.UTC(2026, 11, 1, 10, minutes)).toISOString();
    },
  };
}
