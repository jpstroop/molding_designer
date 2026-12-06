import { guarded } from "./localProfileStore";

/** Where the id of the profile last open in this browser is kept. */
export const OPEN_PROFILE_KEY = "molding-designer-open";

/** The id of the profile last open in this browser, or undefined when none is remembered. */
export function loadOpenId(storage: Pick<Storage, "getItem">): string | undefined {
  return guarded(() => storage.getItem(OPEN_PROFILE_KEY)) ?? undefined;
}

/** Remembers the profile open now, to open it again on the next visit. */
export function saveOpenId(storage: Pick<Storage, "setItem">, id: string): void {
  guarded(() => {
    storage.setItem(OPEN_PROFILE_KEY, id);
  });
}
