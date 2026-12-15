import type { JSX } from "react";
import type { ReactNode } from "react";
import { useState } from "react";
import { useCoarsePointer } from "../events/useCoarsePointer";
import { FootnoteMark } from "../sources/NamingFootnote";
import { useDesigner } from "../state/designerContext";

/**
 * The profile tools, in their own box under the title: the file actions given as `files`, and
 * Start from a code, which starts a new saved profile; then Undo and Redo on their own, whose
 * tooltips name their shortcuts unless the pointer is coarse.
 */
export function ProfileTools({
  canUndo,
  canRedo,
  files,
  onSeed,
}: {
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly files: ReactNode;
  readonly onSeed: (code: string) => void;
}): JSX.Element {
  const { dispatch } = useDesigner();
  const [code, setCode] = useState("");
  const coarse = useCoarsePointer();
  return (
    <section className="dtaw-panel tools" aria-label="Profile tools">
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
        <button type="submit" className="dtaw-button">
          Start
        </button>
      </form>
      <div className="spacer" />
      <button
        type="button"
        className="dtaw-button"
        disabled={!canUndo}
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
        disabled={!canRedo}
        title={coarse ? undefined : "Redo (⇧⌘Z or Ctrl+Y)"}
        onClick={() => {
          dispatch({ type: "redo" });
        }}
      >
        Redo
      </button>
    </section>
  );
}
