/** The undo or redo a key press asks for: ⌘Z or Ctrl+Z undoes; ⇧⌘Z, Ctrl+Shift+Z or Ctrl+Y redoes. */
export function historyKey(
  ev: Pick<KeyboardEvent, "key" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey">,
): { readonly type: "undo" | "redo" } | undefined {
  if (!(ev.metaKey || ev.ctrlKey) || ev.altKey) return undefined;
  const key = ev.key.toLowerCase();
  if (key === "z") return { type: ev.shiftKey ? "redo" : "undo" };
  if (key === "y" && ev.ctrlKey && !ev.shiftKey) return { type: "redo" };
  return undefined;
}

/** True when the key press is going into a text field, which keeps its own undo. */
export function typingIn(target: EventTarget | null): boolean {
  if (target instanceof HTMLTextAreaElement) return true;
  return target instanceof HTMLInputElement && (target.type === "text" || target.type === "search");
}
