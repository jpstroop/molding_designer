import type { Element } from "../../core/element";
import { createElements } from "../../core/element";
import type { RightSide } from "../../core/sides";
import { importErrorMessage } from "../../core/schema/document";
import { parseDocument } from "../../core/schema/document";

/** Where the current profile is kept between visits, as a profile document. */
export const PROFILE_STORAGE_KEY = "molding-designer-profile-v2";

/** A profile restored from this browser. */
export interface SavedProfile {
  readonly els: ReadonlyArray<Element>;
  readonly right: RightSide;
}

/**
 * The profile saved in this browser, or undefined when none is saved, storage is blocked or the
 * saved document can't be read.
 */
export function loadProfile(storage: Pick<Storage, "getItem">): SavedProfile | undefined {
  let text: string | null;
  try {
    text = storage.getItem(PROFILE_STORAGE_KEY);
  } catch {
    return undefined;
  }
  if (text === null) return undefined;
  try {
    const doc = parseDocument(text);
    const els = createElements(doc.elements);
    return {
      els,
      right: { ...doc.right, elements: createElements(doc.right.elements, els.length + 1) },
    };
  } catch (err) {
    importErrorMessage(err);
    return undefined;
  }
}

/** Saves the profile's document; a blocked or full storage leaves it unsaved. */
export function saveProfile(storage: Pick<Storage, "setItem">, documentText: string): boolean {
  try {
    storage.setItem(PROFILE_STORAGE_KEY, documentText);
    return true;
  } catch {
    return false;
  }
}
