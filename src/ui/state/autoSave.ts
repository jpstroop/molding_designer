import type { ProfileStore } from "./profileStore";
import type { ProfileListing } from "./profileStore";
import { StoreError } from "./profileStore";
import { uniqueName } from "./uniqueName";

/** How long changes must pause before they are saved, so a slider's drag saves once. */
export const SAVE_PAUSE_MS = 400;

/** Whether the open profile's latest change is kept: still to be written, written, or not. */
export type SaveStatus = "saving" | "saved" | "failed";

/**
 * What an auto-save reports: a profile it saved for the first time, how each save went, and
 * whether the latest change is kept.
 */
export interface AutoSaveEvents {
  /** The open profile was saved for the first time and given this id. */
  readonly created: (summary: ProfileListing) => void;
  /** A save finished: undefined when it worked, else why it didn't. */
  readonly settled: (problem: StoreError | undefined) => void;
  /** Whether the latest change is kept, each time that changes. */
  readonly status: (status: SaveStatus) => void;
}

/** Saves the open profile as it changes, one save at a time. */
export interface AutoSave {
  /**
   * Follows the profile open now, after saving any change waiting for the one open before: its
   * id, undefined until it is first saved; its name; and its document text as saved.
   */
  readonly follow: (id: string | undefined, name: string, text: string) => void;
  /**
   * Notes the open profile's document text, saved once changes pause. A profile not yet saved is
   * saved under its default name as it is then, numbered if another profile has it.
   */
  readonly change: (text: string, defaultName: string) => void;
  /** Saves later changes to the profile with this id under its new name. */
  readonly rename: (id: string, name: string) => void;
  /** Saves any waiting change now, resolving once every save so far has finished. */
  readonly flush: () => Promise<void>;
}

interface Open {
  id: string | undefined;
  name: string;
  text: string;
}

interface Change {
  readonly text: string;
  readonly defaultName: string;
}

/** An auto-save writing to the store and telling `events` how it went. */
export function autoSave(store: ProfileStore, events: AutoSaveEvents): AutoSave {
  let open: Open = { id: undefined, name: "", text: "" };
  let waiting: Change | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let queue: Promise<void> = Promise.resolve();
  let writing = 0;

  const kept = (): void => {
    if (writing === 0 && waiting === undefined) events.status("saved");
  };

  const stopTimer = (): void => {
    clearTimeout(timer);
    timer = undefined;
  };

  const write = (): void => {
    stopTimer();
    if (waiting === undefined) return;
    const { text, defaultName } = waiting;
    waiting = undefined;
    const target = open;
    target.text = text;
    writing += 1;
    queue = queue
      .then(async () => {
        if (target.id === undefined) {
          const taken = (await store.list()).map(({ name }) => name);
          target.name = uniqueName(defaultName, taken);
        }
        return store.save({ id: target.id, name: target.name, text });
      })
      .then((summary) => {
        writing -= 1;
        events.settled(undefined);
        if (target.id === undefined) {
          target.id = summary.id;
          if (target === open) events.created(summary);
        }
        kept();
      })
      .catch((err: unknown) => {
        if (!(err instanceof StoreError)) throw err;
        writing -= 1;
        events.settled(err);
        events.status("failed");
      });
  };

  return {
    follow: (id, name, text) => {
      write();
      open = { id, name, text };
    },
    change: (text, defaultName) => {
      stopTimer();
      if (text === open.text) {
        if (waiting === undefined) return;
        waiting = undefined;
        kept();
        return;
      }
      if (waiting === undefined) events.status("saving");
      waiting = { text, defaultName };
      timer = setTimeout(write, SAVE_PAUSE_MS);
    },
    rename: (id, name) => {
      if (open.id === id) open.name = name;
    },
    flush: () => {
      write();
      return queue;
    },
  };
}
