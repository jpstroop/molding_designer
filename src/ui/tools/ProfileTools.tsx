import type { Dispatch } from "react";
import type { JSX } from "react";
import type { ReactNode } from "react";
import { useState } from "react";
import { FootnoteMark } from "../sources/NamingFootnote";
import type { DesignerAction } from "../state/designer";

/**
 * The profile tools, in their own box under the title: the file actions given as `files`, and
 * Start from a code, which starts a new saved profile; then Undo and Redo on their own.
 */
export function ProfileTools({
  canUndo,
  canRedo,
  dispatch,
  files,
  onSeed,
}: {
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly dispatch: Dispatch<DesignerAction>;
  readonly files: ReactNode;
  readonly onSeed: (code: string) => void;
}): JSX.Element {
  const [code, setCode] = useState("");
  return (
    <section className="panel tools" aria-label="Profile tools">
      {files}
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
