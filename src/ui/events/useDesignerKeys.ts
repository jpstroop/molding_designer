import type { Dispatch } from "react";
import { useEffect } from "react";
import type { DesignerAction } from "../state/designer";
import { historyKey } from "./historyKeys";
import { keptFromPage } from "./typingIn";

function keyAction(ev: KeyboardEvent): DesignerAction | undefined {
  if (keptFromPage(ev.target)) return undefined;
  if (ev.key === "Escape") return { type: "deselect" };
  const plain = !ev.metaKey && !ev.ctrlKey && !ev.altKey;
  if ((ev.key === "Delete" || ev.key === "Backspace") && plain) return { type: "removeSelected" };
  return historyKey(ev);
}

/**
 * The designer's keys, while it is `active` (shown, not a view in its place), anywhere on the page
 * but in an open dialog or while typing: Escape deselects, Delete or Backspace removes the selected
 * element, and the undo and redo keys undo and redo.
 */
export function useDesignerKeys(dispatch: Dispatch<DesignerAction>, active: boolean): void {
  useEffect(() => {
    if (!active) return;
    const onKey = (ev: KeyboardEvent): void => {
      const action = keyAction(ev);
      if (action === undefined) return;
      if (action.type !== "deselect") ev.preventDefault();
      dispatch(action);
    };
    window.addEventListener("keydown", onKey);
    return (): void => {
      window.removeEventListener("keydown", onKey);
    };
  }, [dispatch, active]);
}
