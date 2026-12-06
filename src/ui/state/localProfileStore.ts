import { attempt } from "../../core/attempt";
import type { ProfileEntry } from "./profileStore";
import type { ProfileStore } from "./profileStore";
import type { ProfileListing } from "./profileStore";
import { StoreError } from "./profileStore";

/** The start of each saved profile's key; the profile's id follows it. */
export const PROFILE_KEY_PREFIX = "molding-designer-profile:";

/** Where the list of saved profiles is kept: each one's id, name and when it last changed. */
export const PROFILE_INDEX_KEY = "molding-designer-profiles";

/** The parts of the browser's storage a local store uses. */
export type ProfileStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** What a local store needs besides its storage; tests give fixed ids and times. */
export interface LocalStoreOptions {
  /** A new profile's id; a random UUID when left out. */
  readonly newId?: () => string;
  /** The time now, as an ISO 8601 time; the clock's when left out. */
  readonly now?: () => string;
}

const QUOTA_ERRORS: ReadonlyArray<string> = ["QuotaExceededError", "NS_ERROR_DOM_QUOTA_REACHED"];

const FULL =
  "This browser’s storage is full, so your profiles aren’t being saved. Back them up, then delete " +
  "some you don’t need.";
const BLOCKED = "This browser blocks storage for this site, so your profiles can’t be saved.";
const UNREADABLE = "The list of saved profiles in this browser can’t be read.";
const GONE = "That profile is no longer saved in this browser.";

/** Runs a call on the browser's storage, turning a refusal into a {@link StoreError}. */
export function guarded<T>(run: () => T): T {
  const result = attempt(run, DOMException);
  if (result instanceof DOMException) {
    throw new StoreError(QUOTA_ERRORS.includes(result.name) ? FULL : BLOCKED);
  }
  return result;
}

function isSummary(value: unknown): value is ProfileListing {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string" &&
    "name" in value &&
    typeof value.name === "string" &&
    "updated" in value &&
    typeof value.updated === "string"
  );
}

function isIndex(value: unknown): value is ReadonlyArray<ProfileListing> {
  return Array.isArray(value) && value.every(isSummary);
}

function settled<T>(run: () => T): Promise<T> {
  return new Promise((resolve) => {
    resolve(run());
  });
}

/**
 * A profile store in the browser's local storage: each profile's document under its own key, and
 * one list of every profile's id, name and when it last changed, written only when one of those
 * changes.
 */
export function localProfileStore(
  storage: ProfileStorage,
  {
    newId = () => crypto.randomUUID(),
    now = () => new Date().toISOString(),
  }: LocalStoreOptions = {},
): ProfileStore {
  const keyOf = (id: string): string => `${PROFILE_KEY_PREFIX}${id}`;
  const readIndex = (): ReadonlyArray<ProfileListing> => {
    const text = guarded(() => storage.getItem(PROFILE_INDEX_KEY));
    if (text === null) return [];
    const parsed = attempt((): unknown => JSON.parse(text), SyntaxError);
    if (!isIndex(parsed)) throw new StoreError(UNREADABLE);
    return parsed;
  };
  const writeIndex = (index: ReadonlyArray<ProfileListing>): void => {
    guarded(() => {
      storage.setItem(PROFILE_INDEX_KEY, JSON.stringify(index));
    });
  };
  const known = (id: string): ReadonlyArray<ProfileListing> => {
    const index = readIndex();
    if (!index.some((summary) => summary.id === id)) throw new StoreError(GONE);
    return index;
  };
  return {
    list: () => settled(() => [...readIndex()].sort((a, b) => b.updated.localeCompare(a.updated))),
    load: (id) =>
      settled(() => {
        const text = guarded(() => storage.getItem(keyOf(id)));
        if (text === null) throw new StoreError(GONE);
        return text;
      }),
    save: ({ id = newId(), name, text, updated = now() }: ProfileEntry) =>
      settled(() => {
        const index = readIndex();
        guarded(() => {
          storage.setItem(keyOf(id), text);
        });
        const summary: ProfileListing = { id, name, updated };
        writeIndex([summary, ...index.filter((entry) => entry.id !== id)]);
        return summary;
      }),
    rename: (id, name) =>
      settled(() => {
        writeIndex(known(id).map((entry) => (entry.id === id ? { ...entry, name } : entry)));
      }),
    remove: (id) =>
      settled(() => {
        const index = readIndex();
        guarded(() => {
          storage.removeItem(keyOf(id));
        });
        writeIndex(index.filter((entry) => entry.id !== id));
      }),
  };
}
