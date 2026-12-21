/** True when the key press is going into a text field, which keeps its own undo. */
export function typingIn(target: EventTarget | null): boolean {
  if (target instanceof HTMLTextAreaElement) return true;
  return target instanceof HTMLInputElement && (target.type === "text" || target.type === "search");
}

/**
 * True when a key press belongs to what it is going into, not to the page: text being typed, or
 * anything in an open dialog.
 */
export function keptFromPage(target: EventTarget | null): boolean {
  if (target instanceof Element && target.closest("dialog[open]") !== null) return true;
  return typingIn(target);
}
