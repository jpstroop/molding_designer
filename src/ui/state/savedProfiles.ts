import { useEffect } from "react";
import { useReducer } from "react";
import { useRef } from "react";
import { useState } from "react";
import { attempt } from "../../core/attempt";
import { attemptAsync } from "../../core/attempt";
import { DocumentError } from "../../core/schema/fields";
import { documentKind } from "../../core/schema/documentKind";
import { autoSave } from "./autoSave";
import type { StatusMessage } from "./designer";
import { SAMPLE } from "./designer";
import type { Library } from "./library";
import { LOADING } from "./library";
import { libraryReducer } from "./library";
import { loadOpenId } from "./openProfile";
import { saveOpenId } from "./openProfile";
import { findSaved } from "./profileCollection";
import { importMessage } from "./profileCollection";
import { importProfiles } from "./profileCollection";
import type { ProfileSides } from "./profileDocument";
import { describeProfile } from "./profileDocument";
import { readProfile } from "./profileDocument";
import type { ProfileListing } from "./profileStore";
import type { ProfileStore } from "./profileStore";
import { StoreError } from "./profileStore";
import { uniqueName } from "./uniqueName";

/** The message for a file that holds neither a profile nor a backup. */
export const WRONG_FILE = "That file isn’t a molding profile or backup.";

/**
 * How opening a file went: whether a single profile in it was opened, and a message to show, or
 * undefined when storage failed and the problem says why.
 */
export interface FileOutcome {
  readonly opened: boolean;
  readonly message: StatusMessage | undefined;
}

/** The saved profiles as the app sees them, and what it can do with them. */
export interface SavedProfiles extends Library {
  /** The store, for reading and writing several profiles at once. */
  readonly store: ProfileStore;
  /**
   * Runs work on the store, showing a {@link StoreError} as the problem and giving undefined for
   * it. Work that `writes` clears the problem when it works.
   */
  readonly run: <T>(work: () => Promise<T>, writes: boolean) => Promise<T | undefined>;
  /**
   * Saves a profile as a new saved profile under this name, numbered if it is taken, and opens
   * it, leaving the one open before saved.
   */
  readonly create: (profile: ProfileSides, name: string) => Promise<void>;
  /**
   * Opens a file of one profile or a backup of several. A profile is saved under the file's name,
   * or opened when the same profile is saved under that name; a backup is imported, and with no
   * saved profile open, the most recently changed one opens.
   */
  readonly openFile: (text: string, fileName: string) => Promise<FileOutcome>;
  /** Opens a saved profile. */
  readonly open: (listing: ProfileListing) => Promise<void>;
  /** Renames a saved profile, numbering the name if another profile has it. */
  readonly rename: (id: string, name: string) => Promise<void>;
  /**
   * Saves what is open as a new profile under the open one's name, or the sample's default name,
   * numbered as names are, and opens it, after saving any waiting change to the one open before. Resolves to
   * whether it was saved.
   */
  readonly saveAsNew: () => Promise<boolean>;
  /** Renames the open profile as {@link SavedProfiles.rename} does; the sample has no name. */
  readonly renameOpen: (name: string) => Promise<void>;
  /**
   * Deletes a saved profile. Deleting the open one opens the most recently changed of the rest,
   * or the sample when none remain.
   */
  readonly remove: (id: string) => Promise<void>;
}

function fileBase(fileName: string): string {
  return fileName.replace(/\.json$/i, "");
}

function failed(text: string): FileOutcome {
  return { opened: false, message: { text, error: true } };
}

/**
 * Keeps the designer's profile in the store: opens the profile last worked on, saves every change
 * to the open profile, and opens, creates, renames and deletes saved profiles. `json` is the open
 * profile's document text and `defaultName` the name it would first be saved under; `show`
 * shows a profile and `report` a message.
 */
export function useSavedProfiles({
  store,
  storage,
  json,
  defaultName,
  show: showProfile,
  report,
}: {
  readonly store: ProfileStore;
  readonly storage: Pick<Storage, "getItem" | "setItem">;
  readonly json: string;
  readonly defaultName: string;
  readonly show: (profile: ProfileSides) => void;
  readonly report: (message: StatusMessage) => void;
}): SavedProfiles {
  const [library, dispatch] = useReducer(libraryReducer, LOADING);
  const openId = useRef<string | undefined>(undefined);
  const started = useRef(false);
  const remember = (id: string): void => {
    const refused = attempt(() => {
      saveOpenId(storage, id);
    }, StoreError);
    if (refused instanceof StoreError) dispatch({ type: "problem", problem: refused.message });
  };
  const [saver] = useState(() => {
    const made = autoSave(store, {
      created: ({ id, name }, copied) => {
        openId.current = id;
        dispatch({ type: "opened", id, name });
        if (!copied) {
          report({ text: `Saved as “${name}”. Click the name to rename it.`, error: false });
        }
        remember(id);
      },
      status: (saving) => {
        dispatch({ type: "saving", saving });
      },
      settled: (problem) => {
        dispatch({ type: "problem", problem: problem?.message });
      },
    });
    made.follow(undefined, "", describeProfile(SAMPLE).json);
    return made;
  });

  const run = async <T>(work: () => Promise<T>, writes: boolean): Promise<T | undefined> => {
    try {
      const done = await work();
      if (writes) dispatch({ type: "problem", problem: undefined });
      return done;
    } catch (err) {
      if (!(err instanceof StoreError)) throw err;
      dispatch({ type: "problem", problem: err.message });
      return undefined;
    }
  };

  const takenNames = async (except?: string): Promise<ReadonlyArray<string>> =>
    (await store.list()).flatMap(({ id, name }) => (id === except ? [] : [name]));

  const show = (next: ProfileSides, id: string | undefined, name: string): void => {
    saver.follow(id, name, describeProfile(next).json);
    openId.current = id;
    dispatch({ type: "shown", id, name });
    showProfile(next);
    if (id !== undefined) remember(id);
  };

  const showText = (text: string, listing: ProfileListing): boolean => {
    const opened = attempt(() => readProfile(text), DocumentError);
    if (opened instanceof DocumentError) {
      report({ text: `Could not open “${listing.name}”: ${opened.message}`, error: true });
      return false;
    }
    show(opened, listing.id, listing.name);
    return true;
  };

  const openNewest = async (): Promise<boolean> => {
    const [newest] = await store.list();
    return newest !== undefined && showText(await store.load(newest.id), newest);
  };

  const create = async (next: ProfileSides, name: string): Promise<void> => {
    const saved = await run(async () => {
      await saver.flush();
      const unique = uniqueName(name, await takenNames());
      return store.save({ name: unique, text: describeProfile(next).json });
    }, true);
    show(next, saved?.id, saved?.name ?? name);
  };

  const open = (listing: ProfileListing): Promise<void> =>
    run(async () => {
      await saver.flush();
      showText(await store.load(listing.id), listing);
    }, false);

  const rename = (id: string, name: string): Promise<void> =>
    run(async () => {
      const unique = uniqueName(name, await takenNames(id));
      await store.rename(id, unique);
      saver.rename(id, unique);
      dispatch({ type: "renamed", id, name: unique });
    }, true);

  const openProfileFile = async (text: string, fileName: string): Promise<FileOutcome> => {
    const opened = attempt(() => readProfile(text), DocumentError);
    if (opened instanceof DocumentError) {
      return failed(`Could not open ${fileName}: ${opened.message}`);
    }
    const name = fileBase(fileName);
    const same = await run(() => findSaved(store, name, describeProfile(opened).json), false);
    if (same === undefined) await create(opened, name);
    else await open(same);
    report({ text: `Opened ${fileName}.`, error: false });
    return { opened: true, message: undefined };
  };

  const importBackup = async (text: string, fileName: string): Promise<FileOutcome> => {
    const imported = await run(async () => {
      const done = await attemptAsync(() => importProfiles(store, text), DocumentError);
      if (!(done instanceof DocumentError) && openId.current === undefined) {
        await saver.flush();
        await openNewest();
      }
      return done;
    }, true);
    if (imported === undefined) return { opened: false, message: undefined };
    if (imported instanceof DocumentError) {
      return failed(`Could not open ${fileName}: ${imported.message}`);
    }
    return { opened: false, message: { text: importMessage(imported), error: false } };
  };

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void run(async () => {
      const listed = await store.list();
      const remembered = loadOpenId(storage);
      const first = listed.find(({ id }) => id === remembered) ?? listed[0];
      if (first !== undefined) showText(await store.load(first.id), first);
    }, false).then(() => {
      dispatch({ type: "ready" });
    });
  }, []);

  useEffect(() => {
    saver.change(json, defaultName);
  }, [saver, json, defaultName]);

  useEffect(() => {
    const flush = (): void => {
      void saver.flush();
    };
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [saver]);

  return {
    ...library,
    store,
    run,
    create,
    open,
    openFile: (text, fileName) => {
      switch (documentKind(text)) {
        case "profile":
          return openProfileFile(text, fileName);
        case "collection":
          return importBackup(text, fileName);
        case undefined:
          return Promise.resolve(failed(WRONG_FILE));
      }
    },
    rename,
    saveAsNew: () => saver.copy(json, library.name ?? defaultName),
    renameOpen: (name) =>
      openId.current === undefined ? Promise.resolve() : rename(openId.current, name),
    remove: (id) =>
      run(async () => {
        await saver.flush();
        await store.remove(id);
        if (id !== openId.current) return;
        if (await openNewest()) return;
        show(SAMPLE, undefined, "");
      }, true),
  };
}
