import type { JSX } from "react";
import { useEffect } from "react";
import { useRef } from "react";
import { useState } from "react";
import type { DesignRecord } from "dtaw-common";
import type { DesignStorage } from "dtaw-common";
import type { ProfileSides } from "../state/profileDescription";

/**
 * On the first load of a visit, once `storage` is ready, asks whether to open one of the saved
 * profiles, the most recently saved first; with none saved, or none that can be listed, it asks
 * nothing and the sample stays. Start with the sample, Escape or a press outside the panel keeps
 * the sample, untitled.
 */
export function OpenOnLoad({
  storage,
}: {
  readonly storage: DesignStorage<ProfileSides>;
}): JSX.Element | undefined {
  const [records, setRecords] = useState<ReadonlyArray<DesignRecord> | undefined>();
  const [closed, setClosed] = useState(false);
  const { ready, list } = storage;
  useEffect(() => {
    if (ready) void list().then(setRecords);
  }, [ready, list]);
  if (closed || records === undefined || records.length === 0) return undefined;
  return (
    <SavedDialog
      records={records}
      onOpen={(id) => {
        setClosed(true);
        void storage.open(id);
      }}
      onClose={() => {
        setClosed(true);
      }}
    />
  );
}

function SavedDialog({
  records,
  onOpen,
  onClose,
}: {
  readonly records: ReadonlyArray<DesignRecord>;
  readonly onOpen: (id: string) => void;
  readonly onClose: () => void;
}): JSX.Element {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="dtaw-dialog dtaw-dialog-narrow open-on-load"
      aria-labelledby="open-on-load-title"
      onCancel={(ev) => {
        ev.preventDefault();
        onClose();
      }}
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) onClose();
      }}
    >
      <div className="dtaw-dialog-body">
        <h2 id="open-on-load-title" className="dtaw-dialog-title">
          Open a saved profile?
        </h2>
        <ul className="dtaw-saved-list" aria-label="Saved profiles">
          {records.map(({ id, name }) => (
            <li key={id} className="dtaw-saved-item">
              <span className="dtaw-saved-name">{name}</span>
              <button
                type="button"
                className="dtaw-button"
                aria-label={`Open “${name}”`}
                onClick={() => {
                  onOpen(id);
                }}
              >
                Open
              </button>
            </li>
          ))}
        </ul>
        <div className="dtaw-dialog-buttons">
          <button type="button" className="dtaw-button" onClick={onClose}>
            Start with the sample
          </button>
        </div>
      </div>
    </dialog>
  );
}
