import type { Kit } from "../../core/cutcheck/kit";
import { KIT_STORAGE_KEY } from "../../core/cutcheck/kit";
import { parseStoredKit } from "../../core/cutcheck/kit";

/** The kit saved in this browser, or the default kit when none is saved or storage is blocked. */
export function loadKit(storage: Pick<Storage, "getItem">): Kit {
  try {
    return parseStoredKit(storage.getItem(KIT_STORAGE_KEY));
  } catch {
    return parseStoredKit(null);
  }
}

/** Saves the kit in this browser; a blocked or full storage leaves the kit unsaved. */
export function saveKit(storage: Pick<Storage, "setItem">, kit: Kit): boolean {
  try {
    storage.setItem(KIT_STORAGE_KEY, JSON.stringify(kit));
    return true;
  } catch {
    return false;
  }
}
