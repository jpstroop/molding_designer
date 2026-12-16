import type { JSX } from "react";
import { useCoarsePointer } from "../events/useCoarsePointer";
import { useDesigner } from "../state/designerContext";
import type { History } from "../state/history";

/**
 * Undo and Redo, each grayed out when the `history` has nothing to undo or redo, with tooltips
 * naming their shortcuts unless the pointer is coarse.
 */
export function UndoButtons({ history }: { readonly history: History }): JSX.Element {
  const { dispatch } = useDesigner();
  const coarse = useCoarsePointer();
  return (
    <>
      <button
        type="button"
        className="dtaw-button"
        disabled={history.past.length === 0}
        title={coarse ? undefined : "Undo (⌘Z or Ctrl+Z)"}
        onClick={() => {
          dispatch({ type: "undo" });
        }}
      >
        Undo
      </button>
      <button
        type="button"
        className="dtaw-button"
        disabled={history.future.length === 0}
        title={coarse ? undefined : "Redo (⇧⌘Z or Ctrl+Y)"}
        onClick={() => {
          dispatch({ type: "redo" });
        }}
      >
        Redo
      </button>
    </>
  );
}
