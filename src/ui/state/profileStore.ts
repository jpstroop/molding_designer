/** A saved profile as a list shows it, without its document. */
export interface ProfileListing {
  readonly id: string;
  readonly name: string;
  /** When the profile last changed, as an ISO 8601 time. */
  readonly updated: string;
}

/** A profile to save: a new one without an id, or a change to the saved profile with that id. */
export interface ProfileEntry {
  readonly id?: string | undefined;
  readonly name: string;
  /** The profile document's text. */
  readonly text: string;
  /** When the profile last changed, as an ISO 8601 time; now when left out. */
  readonly updated?: string | undefined;
}

/**
 * Where profiles are saved, as profile documents' text: reading, parsing and checking them is left
 * to the caller. Every method rejects with a {@link StoreError} when the store can't do it.
 */
export interface ProfileStore {
  /** Every saved profile, the most recently changed first. */
  readonly list: () => Promise<ReadonlyArray<ProfileListing>>;
  /** The document text of the saved profile with this id. */
  readonly load: (id: string) => Promise<string>;
  /** Saves a profile, giving a new one an id, and returns how it is now listed. */
  readonly save: (entry: ProfileEntry) => Promise<ProfileListing>;
  /** Renames the saved profile with this id, leaving when it last changed as it was. */
  readonly rename: (id: string, name: string) => Promise<void>;
  /** Deletes the saved profile with this id. */
  readonly remove: (id: string) => Promise<void>;
}

/** A store that couldn't do what was asked, with a message for the user. */
export class StoreError extends Error {
  override readonly name = "StoreError";
}
