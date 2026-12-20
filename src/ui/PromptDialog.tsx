import type { JSX } from "react";
import type { ReactNode } from "react";
import { useEffect } from "react";
import { useRef } from "react";

/**
 * A narrow modal panel over the designer, opened when it mounts and named by the element whose id
 * is `labelledBy`. Escape or a press outside the panel calls `onClose`, which removes it; the
 * browser never closes it on its own. `className` marks the panel for its own styles.
 */
export function PromptDialog({
  className,
  labelledBy,
  onClose,
  children,
}: {
  readonly className: string;
  readonly labelledBy: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
}): JSX.Element {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      className={`dtaw-dialog dtaw-dialog-narrow ${className}`}
      aria-labelledby={labelledBy}
      onCancel={(ev) => {
        ev.preventDefault();
        onClose();
      }}
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) onClose();
      }}
    >
      <div className="dtaw-dialog-body">{children}</div>
    </dialog>
  );
}
