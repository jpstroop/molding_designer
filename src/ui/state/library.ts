import type { SaveStatus } from "./autoSave";

/** What the app knows about its saved profiles and the open one. */
export interface Library {
  /** Whether the profile to start from has been found. */
  readonly ready: boolean;
  /** The open profile's id, or undefined until it is first saved. */
  readonly openId: string | undefined;
  /** The open profile's name, or undefined until it is first saved. */
  readonly name: string | undefined;
  /** Whether the open profile's latest change is kept. */
  readonly saving: SaveStatus;
  /** Why profiles can't be saved, while they can't. */
  readonly problem: string | undefined;
}

/** A change to what the app knows about its saved profiles. */
export type LibraryAction =
  | { readonly type: "ready" }
  | { readonly type: "opened"; readonly id: string; readonly name: string }
  | { readonly type: "shown"; readonly id: string | undefined; readonly name: string }
  | { readonly type: "renamed"; readonly id: string; readonly name: string }
  | { readonly type: "saving"; readonly saving: SaveStatus }
  | { readonly type: "problem"; readonly problem: string | undefined };

/** Before the profile to start from has been found. */
export const LOADING: Library = {
  ready: false,
  openId: undefined,
  name: undefined,
  saving: "saved",
  problem: undefined,
};

/**
 * Applies a change: a profile saved for the first time, one opened (undefined for one not saved),
 * a rename, how saving goes, or a problem with storage.
 */
export function libraryReducer(state: Library, action: LibraryAction): Library {
  switch (action.type) {
    case "ready":
      return { ...state, ready: true };
    case "opened":
      return { ...state, openId: action.id, name: action.name };
    case "shown":
      return {
        ...state,
        openId: action.id,
        name: action.id === undefined ? undefined : action.name,
        saving: "saved",
      };
    case "renamed":
      return action.id === state.openId ? { ...state, name: action.name } : state;
    case "saving":
      return { ...state, saving: action.saving };
    case "problem":
      return { ...state, problem: action.problem };
  }
}
