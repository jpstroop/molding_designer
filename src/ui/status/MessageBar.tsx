import type { JSX } from "react";
import { useEffect } from "react";
import type { StatusMessage } from "../state/designer";

/** How long a message that isn't an error stays before it fades. */
export const MESSAGE_MS = 6000;

/**
 * A message at the top of the page: one that isn't an error goes after a while, and an error
 * stays until Dismiss.
 */
export function MessageBar({
  message,
  onDismiss,
}: {
  readonly message: StatusMessage | undefined;
  readonly onDismiss: () => void;
}): JSX.Element {
  useEffect(() => {
    if (message === undefined || message.error) return;
    const timer = setTimeout(onDismiss, MESSAGE_MS);
    return (): void => {
      clearTimeout(timer);
    };
  }, [message, onDismiss]);
  return (
    <div className="message-bar">
      <p className={`status ${message?.error === true ? "level-err" : "level-ok"}`} role="status">
        {message?.text}
      </p>
      {message?.error === true && (
        <button type="button" className="button" onClick={onDismiss}>
          Dismiss
        </button>
      )}
    </div>
  );
}
