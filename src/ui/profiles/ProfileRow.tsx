import type { JSX } from "react";
import type { ProfileListing } from "../state/profileStore";

/** What a row of the list is doing: nothing, being renamed, or asking before a delete. */
export type Row =
  | { readonly kind: "idle" }
  | { readonly kind: "renaming"; readonly id: string; readonly draft: string }
  | { readonly kind: "deleting"; readonly id: string };

/** No row renaming or deleting. */
export const IDLE: Row = { kind: "idle" };

const CHANGED = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

/**
 * One saved profile in the list: its name and when it last changed, with Open (Opened for the
 * open profile), Rename, Download and Delete. Rename turns the name into a field; Delete asks first.
 */
export function ProfileRow({
  listing,
  open,
  row,
  onRow,
  onOpen,
  onRename,
  onDownload,
  onDelete,
}: {
  readonly listing: ProfileListing;
  readonly open: boolean;
  readonly row: Row;
  readonly onRow: (row: Row) => void;
  readonly onOpen: () => void;
  readonly onRename: (name: string) => void;
  readonly onDownload: () => void;
  readonly onDelete: () => void;
}): JSX.Element {
  const { id, name, updated } = listing;
  const cancel = (
    <button
      type="button"
      className="button"
      onClick={() => {
        onRow(IDLE);
      }}
    >
      Cancel
    </button>
  );
  if (row.kind === "renaming" && row.id === id) {
    const draft = row.draft.trim();
    return (
      <li className="profile-row" aria-current={open ? "true" : undefined}>
        <form
          className="profile-rename"
          onSubmit={(ev) => {
            ev.preventDefault();
            onRename(draft);
          }}
        >
          <input
            type="text"
            className="profile-name-field"
            aria-label={`New name for “${name}”`}
            value={row.draft}
            autoFocus
            onFocus={(ev) => {
              ev.currentTarget.select();
            }}
            onChange={(ev) => {
              onRow({ kind: "renaming", id, draft: ev.currentTarget.value });
            }}
          />
          <div className="profile-actions">
            <button type="submit" className="button primary" disabled={draft === ""}>
              Rename
            </button>
            {cancel}
          </div>
        </form>
      </li>
    );
  }
  return (
    <li className="profile-row" aria-current={open ? "true" : undefined}>
      <div className="profile-info">
        <span className="profile-name">{name}</span>
        <time className="profile-meta" dateTime={updated}>
          Changed {CHANGED.format(new Date(updated))}
        </time>
      </div>
      {row.kind === "deleting" && row.id === id ? (
        <div className="profile-confirm">
          <p className="problem">Delete “{name}”? This can’t be undone.</p>
          <div className="profile-actions">
            <button type="button" className="button" onClick={onDelete}>
              Delete
            </button>
            {cancel}
          </div>
        </div>
      ) : (
        <div className="profile-actions">
          <button type="button" className="button" disabled={open} onClick={onOpen}>
            {open ? "Opened" : "Open"}
          </button>
          <button
            type="button"
            className="button"
            onClick={() => {
              onRow({ kind: "renaming", id, draft: name });
            }}
          >
            Rename
          </button>
          <button
            type="button"
            className="button"
            title="Save this profile as a file to keep or share."
            onClick={onDownload}
          >
            Download
          </button>
          <button
            type="button"
            className="button"
            onClick={() => {
              onRow({ kind: "deleting", id });
            }}
          >
            Delete
          </button>
        </div>
      )}
    </li>
  );
}
