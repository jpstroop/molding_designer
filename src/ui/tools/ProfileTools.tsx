import type { Dispatch } from "react";
import type { JSX } from "react";
import { useState } from "react";
import { FootnoteMark } from "../sources/NamingFootnote";
import type { DesignerAction } from "../state/designer";

/**
 * The profile tools, in their own box under the title: New and Start from a code, which each
 * start a new saved profile, and Save as new, which saves a copy of the open one; then Undo and
 * Redo on their own.
 */
export function ProfileTools({
  canUndo,
  canRedo,
  dispatch,
  onNew,
  onSaveAsNew,
  onSeed,
}: {
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly dispatch: Dispatch<DesignerAction>;
  readonly onNew: () => void;
  readonly onSaveAsNew: () => void;
  readonly onSeed: (code: string) => void;
}): JSX.Element {
  const [code, setCode] = useState("");
  return (
    <section className="panel tools" aria-label="Profile tools">
      <button type="button" className="button" title="Start a new, empty profile" onClick={onNew}>
        New
      </button>
      <button
        type="button"
        className="button"
        title="Save a copy under a new name and open it"
        onClick={onSaveAsNew}
      >
        Save as new
      </button>
      <form
        className="seed"
        onSubmit={(ev) => {
          ev.preventDefault();
          onSeed(code);
        }}
      >
        <label htmlFor="seed-code">Start from a code</label>
        <FootnoteMark />
        <input
          id="seed-code"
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
        <button type="submit" className="button">
          Start
        </button>
      </form>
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
    </section>
  );
}
