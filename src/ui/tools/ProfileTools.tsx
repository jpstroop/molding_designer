import type { Dispatch } from "react";
import type { JSX } from "react";
import { useState } from "react";
import type { DesignerAction } from "../state/designer";

/**
 * Ways to start or reset the profile, in their own box under the palette: start from a code
 *, open a JSON file (section 9), undo and redo (8.7), and clear.
 */
export function ProfileTools({
  canUndo,
  canRedo,
  dispatch,
}: {
  canUndo: boolean;
  canRedo: boolean;
  dispatch: Dispatch<DesignerAction>;
}): JSX.Element {
  const [code, setCode] = useState("");
  return (
    <section className="panel tools" aria-label="Profile tools">
      <form
        className="seed"
        onSubmit={(ev) => {
          ev.preventDefault();
          dispatch({ type: "seed", code });
        }}
      >
        <label>
          Start from a code
          <input
            name="code"
            type="text"
            placeholder="QOB"
            autoComplete="off"
            spellCheck={false}
            value={code}
            onChange={(ev) => {
              setCode(ev.target.value);
            }}
          />
        </label>
        <button type="submit" className="button">
          Start
        </button>
      </form>
      <label className="button file" title="Open a profile saved as JSON (version 1, 2 or 3)">
        Open JSON
        <input
          type="file"
          accept=".json,application/json"
          onChange={(ev) => {
            const input = ev.currentTarget;
            const file = input.files?.[0];
            input.value = "";
            if (file === undefined) return;
            file.text().then(
              (text) => {
                dispatch({ type: "load", text });
              },
              () => {
                dispatch({
                  type: "message",
                  message: { text: "Could not read that file.", error: true },
                });
              },
            );
          }}
        />
      </label>
      <div className="spacer" />
      <button
        type="button"
        className="button"
        disabled={!canUndo}
        title="Undo (⌘Z or Ctrl+Z)"
        onClick={() => {
          dispatch({ type: "undo" });
        }}
      >
        Undo
      </button>
      <button
        type="button"
        className="button"
        disabled={!canRedo}
        title="Redo (⇧⌘Z or Ctrl+Y)"
        onClick={() => {
          dispatch({ type: "redo" });
        }}
      >
        Redo
      </button>
      <button
        type="button"
        className="button"
        onClick={() => {
          dispatch({ type: "clear" });
        }}
      >
        Clear
      </button>
    </section>
  );
}
