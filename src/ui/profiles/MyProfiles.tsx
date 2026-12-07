import type { JSX } from "react";
import { useReducer } from "react";
import { useRef } from "react";
import { attemptAsync } from "../../core/attempt";
import { DocumentError } from "../../core/schema/fields";
import { downloadJson } from "../export/download";
import { profileFileName } from "../export/download";
import { OpenFile } from "../export/OpenFile";
import { unreadable } from "../export/OpenFile";
import { COLLECTION_FILE_NAME } from "../state/profileCollection";
import { exportProfile } from "../state/profileCollection";
import { exportProfiles } from "../state/profileCollection";
import type { StatusMessage } from "../state/designer";
import type { ProfileListing } from "../state/profileStore";
import type { SavedProfiles } from "../state/savedProfiles";
import { ProfileRow } from "./ProfileRow";
import type { Row } from "./ProfileRow";
import { IDLE } from "./ProfileRow";

interface DialogState {
  readonly list: ReadonlyArray<ProfileListing> | undefined;
  readonly row: Row;
  readonly note: StatusMessage | undefined;
}

type DialogAction =
  | { readonly type: "reset" }
  | { readonly type: "listed"; readonly list: ReadonlyArray<ProfileListing> }
  | { readonly type: "row"; readonly row: Row }
  | { readonly type: "note"; readonly note: StatusMessage };

const CLOSED: DialogState = { list: undefined, row: IDLE, note: undefined };

function dialogReducer(state: DialogState, action: DialogAction): DialogState {
  switch (action.type) {
    case "reset":
      return CLOSED;
    case "listed":
      return { ...state, list: action.list, row: IDLE };
    case "row":
      return { ...state, row: action.row };
    case "note":
      return { ...state, note: action.note };
  }
}

/**
 * A My profiles button that opens a dialog of the profiles saved in this browser: the list, the
 * most recently changed first and the open one marked, to open, rename, download or delete one;
 * Open file… for a profile file or a backup; and Back up all. Escape, Close or a press outside
 * the panel closes it.
 */
export function MyProfiles({ profiles }: { readonly profiles: SavedProfiles }): JSX.Element {
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, dispatch] = useReducer(dialogReducer, CLOSED);
  const { list, row, note } = state;
  const { store, run } = profiles;
  const close = (): void => {
    dialog.current?.close();
  };
  const refresh = async (): Promise<ReadonlyArray<ProfileListing> | undefined> => {
    const listed = await run(() => store.list(), false);
    if (listed !== undefined) dispatch({ type: "listed", list: listed });
    return listed;
  };
  const show = (next: StatusMessage | undefined): void => {
    if (next !== undefined) dispatch({ type: "note", note: next });
  };
  const open = (): void => {
    dispatch({ type: "reset" });
    dialog.current?.showModal();
    void refresh();
  };
  return (
    <>
      <button type="button" className="button" onClick={open}>
        My profiles
      </button>
      <dialog
        ref={dialog}
        className="dialog profiles"
        aria-labelledby="profiles-title"
        onClick={(ev) => {
          if (ev.target === ev.currentTarget) ev.currentTarget.close();
        }}
      >
        <div className="dialog-body">
          <header className="dialog-head">
            <h2 id="profiles-title">My profiles</h2>
            <button type="button" className="button" onClick={close}>
              Close
            </button>
          </header>
          <p className="hint">
            Saved in this browser on this device. Changes save as you work. Back up now and then,
            because clearing your browser data deletes them.
          </p>
          {profiles.problem !== undefined && (
            <p className="problem" role="alert">
              {profiles.problem}
            </p>
          )}
          {list?.length === 0 && <p className="hint">No profiles are saved yet.</p>}
          {list !== undefined && list.length > 0 && (
            <ul className="profile-list" aria-label="Saved profiles">
              {list.map((listing) => (
                <ProfileRow
                  key={listing.id}
                  listing={listing}
                  open={listing.id === profiles.openId}
                  row={row}
                  onRow={(next) => {
                    dispatch({ type: "row", row: next });
                  }}
                  onOpen={() => {
                    close();
                    void profiles.open(listing);
                  }}
                  onRename={(name) => {
                    void profiles.rename(listing.id, name).then(refresh);
                  }}
                  onDownload={() => {
                    void run(
                      () => attemptAsync(() => exportProfile(store, listing), DocumentError),
                      false,
                    ).then((text) => {
                      if (text instanceof DocumentError) {
                        show({ text: `Could not download: ${text.message}`, error: true });
                      } else if (text !== undefined) {
                        downloadJson(text, profileFileName(listing.name));
                      }
                    });
                  }}
                  onDelete={() => {
                    void profiles
                      .remove(listing.id)
                      .then(refresh)
                      .then((left) => {
                        if (left?.length === 0) close();
                      });
                  }}
                />
              ))}
            </ul>
          )}
          <div className="profiles-actions">
            <OpenFile
              onText={(text, fileName) => {
                void profiles.openFile(text, fileName).then(async ({ opened, message }) => {
                  if (opened) {
                    close();
                    return;
                  }
                  show(message);
                  await refresh();
                });
              }}
              onUnreadable={(fileName) => {
                show({ text: unreadable(fileName), error: true });
              }}
            />
            <button
              type="button"
              className="button"
              disabled={list === undefined || list.length === 0}
              onClick={() => {
                void run(
                  () => attemptAsync(() => exportProfiles(store), DocumentError),
                  false,
                ).then((exported) => {
                  if (exported instanceof DocumentError) {
                    show({ text: `Could not back up: ${exported.message}`, error: true });
                  } else if (exported !== undefined) {
                    downloadJson(exported, COLLECTION_FILE_NAME);
                  }
                });
              }}
            >
              Back up all
            </button>
          </div>
          {note !== undefined && (
            <p className={note.error ? "problem" : "hint"} role="status">
              {note.text}
            </p>
          )}
        </div>
      </dialog>
    </>
  );
}
