import type { JSX } from "react";
import { useEffect } from "react";
import { useRef } from "react";
import { useState } from "react";
import { localStorageArea } from "dtaw-common";
import { usePhoneScreen } from "dtaw-common";
import { attempt } from "dtaw-common/core";
import { PROFILE_APP } from "../profiles/profileApp";

/** The local storage key that remembers the phone notice was closed. */
export const PHONE_NOTICE_KEY = `${PROFILE_APP.namespace}-phone-notice`;

/** The value stored under {@link PHONE_NOTICE_KEY} once the notice is closed. */
export const PHONE_NOTICE_SEEN = "seen";

function seenBefore(): boolean {
  return (
    attempt(() => localStorageArea.getItem(PHONE_NOTICE_KEY), DOMException) === PHONE_NOTICE_SEEN
  );
}

/**
 * A notice over the designer, on a phone's screen until it is closed once, saying the designer
 * works best on a larger screen. OK, Escape or a press outside it closes it, and the browser
 * remembers that, so it doesn't come back on later visits; where storage is blocked it stays
 * closed for this visit only. Wider screens never show it.
 */
export function PhoneNotice(): JSX.Element | undefined {
  const phone = usePhoneScreen();
  const [seen, setSeen] = useState(seenBefore);
  if (!phone || seen) return undefined;
  return (
    <NoticeDialog
      onClose={() => {
        attempt(() => {
          localStorageArea.setItem(PHONE_NOTICE_KEY, PHONE_NOTICE_SEEN);
        }, DOMException);
        setSeen(true);
      }}
    />
  );
}

function NoticeDialog({ onClose }: { readonly onClose: () => void }): JSX.Element {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="dtaw-dialog dtaw-dialog-narrow phone-notice"
      aria-labelledby="phone-notice-text"
      onCancel={(ev) => {
        ev.preventDefault();
        onClose();
      }}
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) onClose();
      }}
    >
      <div className="dtaw-dialog-body">
        <p id="phone-notice-text" className="dtaw-dialog-text">
          Most features work on a phone, but the molding designer works best on a laptop, desktop
          computer or tablet.
        </p>
        <div className="dtaw-dialog-buttons">
          <button type="button" className="dtaw-button" onClick={onClose}>
            OK
          </button>
        </div>
      </div>
    </dialog>
  );
}
